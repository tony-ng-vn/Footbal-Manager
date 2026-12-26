"""Shot placement: three forwards on the same chances, clips and the result files.

The hand-written forward, the same forward placing its contact (the brain
option `placeContact`), and experiment 07's frozen learned forward all play
experiment 07's finishing drill (../07-finishing-vs-keeper/drill.ts). Nothing
is trained here. Run from the repository root:

    py=research/intelligence/.venv/bin/python
    lab=research/rl/experiments/09-shot-placement/lab.py
    "$py" "$lab" evaluate --split validation --offset 5000000 --count 2000 --label i1 --out logs/validation-i1.json

For long evaluations, add --save-trials artifacts/rl/chances.json.gz
with a new path relative to the working directory. If the report fails after
collection, replace --save-trials with --from-trials and keep the other
settings. This reads the original outcomes and records the summary commit
separately. It supplies no new evidence about the current simulator.
The archive covers complete collections only. An interrupted write requires
a new path. REPORT.md lists the historical commands.
"""
from __future__ import annotations

import argparse
import gzip
import importlib.util
import json
from itertools import islice
import os
import queue
import subprocess
import sys
import threading
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
sys.path.insert(0, str(REPO / "research/rl/train"))
from resampling import bootstrap_sums  # noqa: E402

SEVEN = REPO / "research/rl/experiments/07-finishing-vs-keeper"
_spec = importlib.util.spec_from_file_location("seven_lab", SEVEN / "lab.py")
seven = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seven)  # describe, wilson, write, seeds, main_checkout and the leg budget check

EXPERIMENT = "09-shot-placement"
SEEDS = "07-finishing-vs-keeper"  # this study uses experiment 07's block at offsets nobody has used
USAGE = HERE / "logs/usage.jsonl"
WORKERS = max(1, min(2, int(os.environ.get("RL_WORKERS", "2"))))
CONDITIONS = ["familiar", "keeper-on-line", "keeper-far-out", "defender-close"]
HELD_OUT = CONDITIONS[1:]
SHOWCASE = Path("artifacts/rl-showcase") / EXPERIMENT / "replays"  # in the main checkout, where the renderer looks
LEARNED = "research/rl/experiments/07-finishing-vs-keeper/weights/final-legal.json"
# name -> the drill arm, the forward's own brain settings and the scoreboard label. The option is named in every arm,
# so an arm means the same thing whatever the game's default is. The learned forward keeps the brain it was trained on.
ARMS = {
    "hand-written": {"arm": {"kind": "ordinary"}, "brain": {"placeContact": False}, "label": "Hand-written"},
    "placed": {"arm": {"kind": "ordinary"}, "brain": {"placeContact": True}, "label": "Hits its aim"},
    "learned": {"arm": {"kind": "learned", "policy": {"net": json.loads((REPO / LEARNED).read_text())["net"]}}, "brain": {"placeContact": False},
                "label": "Learned finisher"},
}
PAIRS = [("placed", "hand-written"), ("learned", "hand-written"), ("learned", "placed")]


class Worker:
    def __init__(self):
        self.proc = subprocess.Popen(["nice", "-n", "10", "node", "--no-warnings", str(HERE / "worker.ts")], cwd=REPO,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        self.next = 0
        self.cpu = 0.0

    def call(self, op: str, **fields):
        self.next += 1
        self.proc.stdin.write(json.dumps({"id": self.next, "op": op, **fields}) + "\n")
        self.proc.stdin.flush()
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("drill worker exited")
        reply = json.loads(line)
        if "error" in reply:
            raise RuntimeError(reply["error"])
        self.cpu += reply["ms"] / 1000
        return reply["result"]

    def close(self):
        try:
            self.proc.stdin.close()
        except OSError:
            pass
        self.proc.terminate()
        try:
            self.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.proc.kill()


class Pool:
    """At most two simulation workers under `nice`, as assigned."""

    def __init__(self, label: str, workers: int = WORKERS):
        self.label = label
        self.workers = [Worker() for _ in range(workers)]
        self.chances = 0
        self.seconds = 0.0
        self.decisions = 0
        self.started = time.time()
        spec = self.workers[0].call("spec")
        if abs(spec["budget"] - seven.BUDGET) > 1e-9:
            raise RuntimeError("The leg budget in drill.ts changed")
        self.disc = spec["disc"]  # the keeper's body radius plus the ball's, metres

    def run(self, jobs: list[tuple[list[int], str, bool, str]], chunk: int = 250) -> list[list[dict]]:
        """Each job is (seeds, arm name, leg limit, condition). Results come back in job order."""
        todo: queue.Queue = queue.Queue()
        out: list[list] = [[None] * ((len(j[0]) + chunk - 1) // chunk) for j in jobs]
        for j, (seed_list, name, limit, condition) in enumerate(jobs):
            for k, at in enumerate(range(0, len(seed_list), chunk)):
                todo.put((j, k, seed_list[at:at + chunk], name, limit, condition))
        errors: list[BaseException] = []

        def work(worker: Worker):
            while not errors:
                try:
                    j, k, part, name, limit, condition = todo.get_nowait()
                except queue.Empty:
                    return
                try:
                    options = {"limit": limit, "condition": condition}
                    if ARMS[name]["brain"]:
                        options["brain"] = ARMS[name]["brain"]
                    out[j][k] = worker.call("run", seeds=part, arm=ARMS[name]["arm"], options=options)
                except BaseException as error:  # noqa: BLE001
                    errors.append(error)

        threads = [threading.Thread(target=work, args=(w,)) for w in self.workers]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        if errors:
            raise errors[0]
        flat = [[r for part in parts for r in part] for parts in out]
        for rows in flat:
            self.chances += len(rows)
            self.seconds += sum(r["seconds"] for r in rows)
            self.decisions += sum(r["decisions"] for r in rows)
        return flat

    def call(self, op: str, **fields):
        return self.workers[0].call(op, **fields)

    def close(self):
        USAGE.parent.mkdir(parents=True, exist_ok=True)
        with USAGE.open("a") as f:
            f.write(json.dumps({"label": self.label, "chances": self.chances, "simulatedSeconds": round(self.seconds, 1),
                                "decisions": self.decisions, "workerCpuSeconds": round(sum(w.cpu for w in self.workers), 1),
                                "wallSeconds": round(time.time() - self.started, 1), "workers": len(self.workers)}) + "\n")
        for w in self.workers:
            w.close()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


METRICS = {"direct": "direct", "goals": "goal", "directWithoutBursts": "clean", "directClearOfKeeper": "clear"}


def paired(pool: Pool, a: list[dict], b: list[dict]) -> dict:
    """Keep the same openings and bootstrap draws across all four scores."""
    if any(x["seed"] != y["seed"] for x, y in zip(a, b, strict=True)):
        raise ValueError("Cannot pair different openings")
    columns = [[x[key] - y[key] for x, y in zip(a, b)] for key in METRICS.values()]
    summaries = pool.call("summarizeColumns", columns=columns)
    result = {}
    for (name, key), s in zip(METRICS.items(), summaries, strict=True):
        result[name] = {"metric": key, "n": s["n"], "delta": round(s["mean"], 5),
                        "ci95": [round(v, 5) for v in s["ci95"]], "boot95": [round(v, 5) for v in s["boot95"]],
                        "gained": s["gained"], "equal": s["equal"], "lost": s["lost"],
                        "signP": round(s["signP"], 5), "verdict": s["verdict"],
                        "a": sum(x[key] for x in a), "b": sum(y[key] for y in b)}
    return result


def describe(rows: list[dict]) -> dict:
    """Experiment 07's totals for one arm, plus how its direct goals passed the keeper.

    The engine lets a ball meet boots only. `throughKeeper` counts direct goals where the untouched ball passed
    inside the disc the keeper's body stands on, and `directClearOfKeeper` is the count without them or any lofted ball.
    """
    out = seven.describe(rows)
    # No distance when the forward's last contact and the goal fall between the same two frames: the ball was never free.
    gaps = sorted(r["keeperGap"] for r in rows if r["direct"] and r.get("keeperGap") is not None)
    out.update({"throughKeeper": sum(r["through"] for r in rows), "loftedPastKeeper": sum(r["lofted"] for r in rows),
                "directClearOfKeeper": sum(r["clear"] for r in rows), "directGoalsWithNoFreeBall": sum(1 for r in rows if r["direct"] and r.get("keeperGap") is None),
                "closestToKeeperOnDirectGoals": [gaps[int(q * (len(gaps) - 1))] for q in (.1, .5, .9)] if gaps else None})
    return out


def recovered(base: list[dict], placed: list[dict], learned: list[dict], key: str = "direct") -> dict:
    """Share of the learned forward's gain that the placed contact recovers, with a bootstrap interval over chances."""
    b, p, l = (np.array([r[key] for r in rows], dtype=float) for rows in (base, placed, learned))
    rng = np.random.default_rng(9)
    gain, room = bootstrap_sums(rng, 2000, p - b, l - b)
    shares = np.sort(gain[room > 0] / room[room > 0])
    return {"share": round(float((p - b).sum() / (l - b).sum()), 4) if (l - b).sum() else None,
            "boot95": [round(float(shares[int(.025 * len(shares))]), 4), round(float(shares[int(.975 * len(shares)) - 1]), 4)]}


def save_trials(path, plan, commit, batches):
    """Finish the archive before any descriptive or paired statistics run."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(path, "xt", compresslevel=1) as f:
        print(json.dumps({"version": 1, "commit": commit, "plan": plan}), file=f)
        for rows in batches:
            print(json.dumps(rows, separators=(",", ":")), file=f)


def read_trials(path, plan, jobs):
    # Read through EOF to check the gzip trailer. Never fill gaps by running
    # the current simulator against part of an earlier experiment.
    with gzip.open(path, "rt") as f:
        header = json.loads(next(f))
        if header.get("version") != 1 or header.get("plan") != plan:
            raise ValueError("Saved trials do not match this evaluation")
        batches = []
        for rows, (seeds, *_) in zip(map(json.loads, f), jobs, strict=True):
            if [r["seed"] for r in rows] != seeds:
                raise ValueError("Wrong seed order in saved trials")
            batches.append(rows)
    return header["commit"], batches


def evaluate(args):
    """Every arm on the same chances, with and without the leg limit. Paired differences are per chance."""
    seed_list = seven.seeds(SEEDS, args.split, args.count, args.offset)
    conditions, legs = args.conditions.split(","), args.legs.split(",")
    names = args.arms.split(",")
    out = {"split": args.split, "offset": args.offset, "seeds": [seed_list[0], seed_list[-1]], "label": args.label,
           "commit": subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO, capture_output=True, text=True).stdout.strip(),
           "arms": {n: {"label": ARMS[n]["label"], "brain": ARMS[n]["brain"], "weights": LEARNED if n == "learned" else None} for n in names},
           "legs": {}}
    out["note"] = ("direct = the ball crosses the goal line after only the forward touched it. through = a direct goal where the untouched ball passed "
                   "inside the keeper's body disc (body radius plus ball radius from his centre), which the engine allows because a ball meets boots only. "
                   "clear = direct, not through and not above boot height past him.")
    destination = Path(args.out) if os.path.isabs(args.out) else HERE / args.out
    archive = args.from_trials or args.save_trials
    if archive and destination.resolve() == archive.resolve():
        raise ValueError("Trials and report must have different paths")
    if args.save_trials and archive.exists():
        raise FileExistsError(archive)
    phase = "summarize" if args.from_trials else "evaluate"
    with Pool(f"{phase} {args.split} {args.label}", 1 if args.from_trials else WORKERS) as pool:
        out["keeperDisc"] = pool.disc
        jobs = [(seed_list, name, leg == "legal", condition) for leg in legs for condition in conditions for name in names]
        plan = {"split": args.split, "seeds": out["seeds"], "conditions": conditions, "legs": legs,
                "names": names, "arms": [ARMS[name] for name in names], "keeperDisc": pool.disc}
        if args.from_trials:
            out["summaryCommit"] = out["commit"]
            out["commit"], batches = read_trials(archive, plan, jobs)
        else:
            batches = pool.run(jobs)
            if args.save_trials:
                save_trials(archive, plan, out["commit"], batches)
        results = iter(batches)
        for leg in legs:
            every, panels = {}, {}
            for condition in conditions:
                runs = every[condition] = {name: next(results) for name in names}
                for rows in runs.values():
                    for r in rows:
                        r["clean"] = 0 if r["bursts"] else r["direct"]  # the strict count for the exploit audit: a chance with any contact burst scores nothing
                        r["clear"] = 0 if r["through"] or r["lofted"] else r["direct"]  # a goal that would also beat a keeper with a body
                panel = {"arms": {name: describe(rows) for name, rows in runs.items()}, "paired": {}}
                for a, b in PAIRS:
                    if a in runs and b in runs:
                        row = panel["paired"][f"{a} minus {b}"] = paired(pool, runs[a], runs[b])
                        if args.list:  # seed and the second the chance was decided
                            for field, first, second in (("gainedSeeds", a, b), ("lostSeeds", b, a)):
                                examples = ([x["seed"], round(x["seconds"], 2)] for x, y in zip(runs[first], runs[second])
                                            if x["direct"] > y["direct"])
                                row[field] = list(islice(examples, args.list)) if args.list > 0 else list(examples)[:args.list]
                if all(n in runs for n in ARMS):
                    panel["recovered"] = recovered(runs["hand-written"], runs["placed"], runs["learned"])
                    panel["recoveredClearOfKeeper"] = recovered(runs["hand-written"], runs["placed"], runs["learned"], "clear")
                panels[condition] = panel
                print(leg, condition, json.dumps({n: [d["directGoals"], d["throughKeeper"], d["loftedPastKeeper"], d["goals"], d["shots"]] for n, d in panel["arms"].items()}),
                      json.dumps({k: [v["direct"]["delta"], v["direct"]["ci95"], v["direct"]["verdict"], "clear", v["directClearOfKeeper"]["delta"],
                                      v["directClearOfKeeper"]["ci95"], v["directClearOfKeeper"]["verdict"]] for k, v in panel["paired"].items()}),
                      json.dumps(panel.get("recovered")), json.dumps(panel.get("recoveredClearOfKeeper")), flush=True)
            leg_out = {"panels": panels}
            # One pooled row over the held-out conditions: average the conditions that share a seed first.
            pooled = [c for c in conditions if c in HELD_OUT]
            if len(pooled) > 1:
                leg_out["pooledHeldOut"] = {"conditions": pooled, "chances": len(seed_list) * len(pooled)}
                for a, b in PAIRS:
                    if a not in names or b not in names:
                        continue
                    columns = [[sum(every[c][a][i][key] - every[c][b][i][key] for c in pooled) / len(pooled)
                                for i in range(len(seed_list))] for key in METRICS.values()]
                    summaries = pool.call("summarizeColumns", columns=columns)
                    for key, s in zip(METRICS.values(), summaries, strict=True):
                        leg_out["pooledHeldOut"][f"{a} minus {b} ({key})"] = {
                            "n": s["n"], "delta": round(s["mean"], 5), "ci95": [round(v, 5) for v in s["ci95"]],
                            "boot95": [round(v, 5) for v in s["boot95"]], "gained": s["gained"], "equal": s["equal"], "lost": s["lost"],
                            "verdict": s["verdict"], a: sum(r[key] for c in pooled for r in every[c][a]),
                            b: sum(r[key] for c in pooled for r in every[c][b])}
                print(leg, "pooled", json.dumps({k: v for k, v in leg_out["pooledHeldOut"].items() if "(direct)" in k}), flush=True)
            out["legs"][leg] = leg_out
    seven.write(destination, out)


def media(args):
    """Pick demo chances where the arms visibly differ and write their replays for the renderer."""
    demo = seven.seeds(SEEDS, "demo", args.count, args.offset)
    out = Path(args.out) if args.out else seven.main_checkout() / SHOWCASE
    out.mkdir(parents=True, exist_ok=True)
    with Pool("media") as pool:
        names = list(ARMS)
        legal = dict(zip(names, pool.run([(demo, n, True, "familiar") for n in names])))
        free = dict(zip(names[:2], pool.run([(demo, n, False, "familiar") for n in names[:2]])))
        runs = {n: {r["seed"]: r for r in rows} for n, rows in legal.items()}
        game = {n: {r["seed"]: r for r in rows} for n, rows in free.items()}
        chance = {seed: pool.call("chance", seed=seed, condition="familiar") for seed in demo}
        alone = lambda seed: len(chance[seed]["players"]) == 2  # noqa: E731
        o, p, l = runs["hand-written"], runs["placed"], runs["learned"]
        scratch = REPO / "artifacts/rl" / EXPERIMENT / "scratch-clip.json.gz"
        scratch.parent.mkdir(parents=True, exist_ok=True)

        def events(seed, name, limit=True):
            """What happened on one chance, read from a scratch recording."""
            options = {"limit": limit, "condition": "familiar"}
            if ARMS[name]["brain"]:
                options["brain"] = ARMS[name]["brain"]
            pool.call("record", seed=seed, arm=ARMS[name]["arm"], options=options, label="scratch", out=str(scratch))
            found = json.loads(gzip.open(scratch, "rt").read())["events"]
            scratch.unlink()
            return found

        def crossing(seed, name, limit=True):
            return next((abs(e["position"]["y"]) for e in events(seed, name, limit) if e["kind"] == "goal"), 0.)

        def off_aim(seed, name, limit=True):
            """How far from its aim a goal crossed the line, in metres. A clip that says the ball went where it was aimed has to show that."""
            options = {"limit": limit, "condition": "familiar"}
            if ARMS[name]["brain"]:
                options["brain"] = ARMS[name]["brain"]
            pool.call("record", seed=seed, arm=ARMS[name]["arm"], options=options, label="scratch", out=str(scratch))
            clip = json.loads(gzip.open(scratch, "rt").read())
            scratch.unlink()
            strikes = [e for e in clip["events"] if e.get("player") == "home-9" and e["kind"] == "strike"]
            goal = next((e for e in clip["events"] if e["kind"] == "goal"), None)
            if not strikes or not goal:
                return 9.
            frames = clip["frames"]
            aim = frames[min(len(frames) - 1, int(strikes[-1]["time"] * 20 + 1e-9) - frames[0]["tick"])]["intents"][0].get("aim")
            return abs(goal["position"]["y"] - aim["y"]) if aim else 9.

        def on_aim(seeds_, name, limit=True, within=.5, look=16):
            return next((s for s in seeds_[:look] if off_aim(s, name, limit) < within), None)

        pick = {}
        shot = lambda r: r["bootSpeed"] >= 6  # noqa: E731
        # The same chance three ways: the hand-written shot is saved from range, the placed contact and the learned forward both score.
        # A goal shown as a goal is one that would beat a keeper with a body: never one through his body disc.
        clear = lambda r: r["direct"] and not r["through"] and not r["lofted"] and not r["bursts"]  # noqa: E731
        three = [s for s in demo if alone(s) and not o[s]["goal"] and o[s]["keeperTouch"] and shot(o[s]) and o[s]["shotRange"] > 9
                 and clear(p[s]) and clear(l[s]) and not o[s]["bursts"]]
        three.sort(key=lambda s: (o[s]["touches"] + p[s]["touches"], -p[s]["shotRange"]))
        pick["same-chance"] = on_aim(three, "placed")
        used = lambda: {s for s in pick.values() if s is not None}  # noqa: E731
        # A finish inside the post: of the placed contact's goals from range that the hand-written player did not score,
        # the one that crossed the line nearest a post.
        corners = [s for s in demo if clear(p[s]) and not o[s]["goal"] and p[s]["shotRange"] > 10 and s not in used()]
        corners.sort(key=lambda s: -p[s]["shotRange"])
        corners = sorted(corners[:16], key=lambda s: -crossing(s, "placed"))
        pick["inside-the-post"] = on_aim(corners, "placed")
        # With a defender chasing.
        pressed = [s for s in demo if not alone(s) and clear(p[s]) and not o[s]["goal"] and shot(o[s]) and s not in used()]
        pressed.sort(key=lambda s: -p[s]["shotRange"])
        pick["defender-chasing"] = on_aim(pressed, "placed")
        # The honest one: the hand-written player scores and the placed contact does not.
        worse = [s for s in demo if clear(o[s]) and not p[s]["goal"] and shot(p[s]) and s not in used()]
        worse.sort(key=lambda s: (o[s]["touches"], -o[s]["shotRange"]))
        pick["placed-worse"] = worse[0] if worse else None
        # The game's own leg, no limit: the same comparison where the game itself would play it.
        go, gp = game["hand-written"], game["placed"]
        own = [s for s in demo if alone(s) and not go[s]["goal"] and go[s]["keeperTouch"] and shot(go[s]) and go[s]["shotRange"] > 10
               and clear(gp[s]) and s not in used()]
        own.sort(key=lambda s: (go[s]["touches"] + gp[s]["touches"], -gp[s]["shotRange"]))
        pick["game-leg"] = on_aim(own, "placed", limit=False)
        print("picked", json.dumps(pick), flush=True)

        def rec(clip, side, name, seed, caption, until, limit=True):
            path = out / f"{clip}.{side}.json.gz"
            path.unlink(missing_ok=True)  # a recording is never reused after the forward changes
            options = {"limit": limit, "condition": "familiar", "until": until}
            if ARMS[name]["brain"]:
                options["brain"] = ARMS[name]["brain"]
            r = pool.call("record", seed=seed, arm=ARMS[name]["arm"], options=options, label=ARMS[name]["label"], caption=caption,
                          out=str(path), experiment=EXPERIMENT)
            return {"label": ARMS[name]["label"], "role": "learned" if name == "learned" else "candidate" if name == "placed" else "reference",
                    "arm": name, "legLimit": limit, "brain": ARMS[name]["brain"], "weights": LEARNED if name == "learned" else None,
                    "recording": path.name, "goal": r["goal"], "direct": r["direct"], "end": r["end"], "decidedAt": round(r["seconds"], 2),
                    "shotSpeed": round(r["shotSpeed"], 2), "bootSpeed": round(r["bootSpeed"], 2), "runAtShot": round(r["run"], 2),
                    "shotRange": round(r["shotRange"], 2)}

        clips = []

        def compare(clip, seed, right, caption, limit=True):
            """The hand-written player is always on the left. Both sides are recorded to the same second."""
            if seed is None:
                return
            table = runs if limit else game
            until = round(max(table[n][seed]["seconds"] for n in ("hand-written", right)) + 1.5, 2)
            clips.append({"id": clip, "kind": "compare", "env": "11v11", "seed": seed, "from": 0, "to": until,
                          "left": rec(clip, "left", "hand-written", seed, caption, until, limit),
                          "right": rec(clip, "right", right, seed, caption, until, limit), "caption": caption, "focus": ["home-9"]})

        def single(clip, seed, name, caption):
            if seed is None:
                return
            until = round(runs[name][seed]["seconds"] + 1.5, 2)
            clips.append({"id": clip, "kind": "single", "env": "11v11", "seed": seed, "from": 0, "to": until,
                          "left": rec(clip, "left", name, seed, caption, until), "caption": caption, "focus": ["home-9"]})

        s = pick["same-chance"]
        compare("same-chance-hand-written-vs-placed", s, "placed", "Same chance. Left: aimed at the corner, the ball drifts back to the keeper. Right: the ball goes where it was aimed.")
        compare("same-chance-hand-written-vs-learned", s, "learned", "Same chance. The learned forward found the same answer by trial and error.")
        single("inside-the-post", pick["inside-the-post"], "placed", "The hand-written player, placing its contact, finishes inside the post.")
        compare("defender-chasing", pick["defender-chasing"], "placed", "A defender is chasing. The ball still goes where it was aimed.")
        compare("placed-worse", pick["placed-worse"], "placed", "It is not always better. Here the old strike scores and the placed one does not.")
        compare("game-leg", pick["game-leg"], "placed", "The game's own leg, no research limit. Left is saved. Right finds the corner.", limit=False)
    seven.write(HERE / "media.json", {
        "experiment": EXPERIMENT, "ladder": "ladder.json",
        "note": "Drill clips. Each recording is the game's Replay shape with a meta header, written by `lab.py media` through experiment 07's "
                "drill (not by cli.ts record, which plays whole matches and cannot play a drill chance). env is 11v11 because the chance is "
                "played on the full-size pitch. The recordings are `<clip id>.<side>.json.gz` in `replays`, a git-ignored folder under the "
                "main checkout. In a comparison the hand-written player is on the left, both sides start at 0 and run to the same second, "
                "a second and a half after the later of the two chances is decided. A chance lasts at most 8 s. No video is rendered here.",
        "replays": str(SHOWCASE), "demoSeeds": [demo[0], demo[-1]], "clips": clips})
    print(json.dumps([[c["id"], c["seed"], c["to"]] for c in clips]))


CONDITION_LABELS = {"familiar": "Familiar keeper and defender", "keeper-on-line": "Held out: keeper starts on his line",
                    "keeper-far-out": "Held out: keeper starts far out", "defender-close": "Held out: defender starts close"}


def panel_row(panel: dict, opponent: str, leg: str) -> dict:
    """One results.json panel: the placed contact minus the hand-written forward, per 100 chances."""
    arms, d = panel["arms"], panel["paired"]["placed minus hand-written"]
    pct = lambda x: round(100 * x, 2)  # noqa: E731
    clear = d["directClearOfKeeper"]
    return {"opponent": opponent, "legLimit": leg == "legal", "compares": "Hits its aim minus Hand-written", "unit": "direct goals per 100 chances",
            "games": d["direct"]["n"], "baseline": arms["hand-written"]["directGoals"], "learned": arms["placed"]["directGoals"],
            "reference": arms["learned"]["directGoals"], "delta": pct(d["direct"]["delta"]), "ci95": [pct(v) for v in d["direct"]["ci95"]],
            "boot95": [pct(v) for v in d["direct"]["boot95"]], "gained": d["direct"]["gained"], "equal": d["direct"]["equal"], "lost": d["direct"]["lost"],
            "verdict": d["direct"]["verdict"], "recoveredShareOfReferenceGain": panel["recovered"],
            "throughKeeper": {n: arms[n]["throughKeeper"] for n in arms},
            "clearOfKeeper": {"baseline": arms["hand-written"]["directClearOfKeeper"], "learned": arms["placed"]["directClearOfKeeper"],
                              "reference": arms["learned"]["directClearOfKeeper"], "delta": pct(clear["delta"]), "ci95": [pct(v) for v in clear["ci95"]],
                              "boot95": [pct(v) for v in clear["boot95"]], "gained": clear["gained"], "lost": clear["lost"], "verdict": clear["verdict"],
                              "recoveredShareOfReferenceGain": panel["recoveredClearOfKeeper"]},
            "withoutBursts": {"delta": pct(d["directWithoutBursts"]["delta"]), "ci95": [pct(v) for v in d["directWithoutBursts"]["ci95"]],
                              "boot95": [pct(v) for v in d["directWithoutBursts"]["boot95"]]},
            "flags": {n: arms[n]["flags"] for n in arms}}


def results(args):
    """results.json and ladder.json from the logged runs. Nothing is simulated here."""
    read = lambda name: json.loads((HERE / "logs" / name).read_text())  # noqa: E731
    final, v1, v2 = read("final.json"), read("validation-i1.json"), read("validation-i2.json")
    extra = json.loads((HERE / "results.extra.json").read_text())  # the written parts: title, question, iterations, match checks
    head = final["legs"]["legal"]["panels"]["familiar"]
    row = panel_row(head, CONDITION_LABELS["familiar"] + ", final chances", "legal")
    n = row["games"]
    headline = {"metric": "Direct goals", "unit": "per 100 chances", "higherIsBetter": True,
                "baseline": round(100 * row["baseline"] / n, 2), "learned": round(100 * row["learned"] / n, 2), "candidateLabel": ARMS["placed"]["label"],
                "delta": row["delta"], "ci95": row["ci95"], "boot95": row["boot95"], "n": n, "gained": row["gained"], "lost": row["lost"],
                "verdict": row["verdict"],
                "reference": {"label": ARMS["learned"]["label"], "rate": round(100 * row["reference"] / n, 2), "recoveredShare": row["recoveredShareOfReferenceGain"]},
                "clearOfKeeper": {**{k: (round(100 * v / n, 2) if k in ("baseline", "learned", "reference") else v) for k, v in row["clearOfKeeper"].items()},
                                  "note": "the same count without goals where the untouched ball passed inside the keeper's body disc or above boot height"},
                "measure": "direct goals per 100 chances: the ball crosses the goal line after only the forward touched it, keeper present, "
                           "every leg limited to 7.557 m/s relative to the runner",
                "rule": "win needs the normal and bootstrap 95% intervals of the paired difference above zero on the familiar final chances with the leg limit",
                "note": "`learned` holds the candidate's rate, as the showcase expects. The candidate here is the hand-written forward with one option on. "
                        "The trained forward from experiment 07 is `reference`."}
    panels = []
    for leg in ("legal", "unlimited"):
        for condition in CONDITIONS:
            panels.append(panel_row(final["legs"][leg]["panels"][condition], CONDITION_LABELS[condition], leg))
        pooled = final["legs"][leg]["pooledHeldOut"]
        d, c = pooled["placed minus hand-written (direct)"], pooled["placed minus hand-written (clear)"]
        panels.append({"opponent": "Pooled held-out conditions", "legLimit": leg == "legal", "compares": "Hits its aim minus Hand-written",
                       "unit": "direct goals per 100 chances", "games": pooled["chances"], "baseline": d["hand-written"], "learned": d["placed"],
                       "reference": pooled["learned minus hand-written (direct)"]["learned"], "delta": round(100 * d["delta"], 2),
                       "ci95": [round(100 * v, 2) for v in d["ci95"]], "boot95": [round(100 * v, 2) for v in d["boot95"]], "gained": d["gained"],
                       "equal": d["equal"], "lost": d["lost"], "verdict": d["verdict"], "seeds": d["n"],
                       "clearOfKeeper": {"baseline": c["hand-written"], "learned": c["placed"], "delta": round(100 * c["delta"], 2),
                                         "ci95": [round(100 * v, 2) for v in c["ci95"]], "boot95": [round(100 * v, 2) for v in c["boot95"]], "verdict": c["verdict"]}})
    usage = [json.loads(line) for line in USAGE.read_text().splitlines() if line.strip()]
    chances = sum(u["chances"] for u in usage)
    matches = extra["matchUsage"]  # games, simulatedMinutes, decisions, cpuSeconds of the 11v11 and 3v3 checks
    unlogged = extra["notLogged"]
    cpu = sum(u["workerCpuSeconds"] for u in usage) + matches["cpuSeconds"] + unlogged["cpuSeconds"]
    simulations = {"games": chances + matches["games"] + unlogged["chances"], "gamesLabel": "chances played",
                   "simulatedMinutes": round((sum(u["simulatedSeconds"] for u in usage) + unlogged["simulatedSeconds"]) / 60 + matches["simulatedMinutes"]),
                   "decisions": sum(u["decisions"] for u in usage) + matches["decisions"] + unlogged["decisions"], "cpuHours": round(cpu / 3600, 2),
                   "unit": "a game here is one chance of at most 8 s in the drill, or one opening of the 11v11 and 3v3 match checks; "
                           "a decision is one player's request on one 20 Hz tick. Nothing was trained",
                   "drill": {"chances": chances, "simulatedMinutes": round(sum(u["simulatedSeconds"] for u in usage) / 60),
                             "decisions": sum(u["decisions"] for u in usage), "workerCpuSeconds": round(sum(u["workerCpuSeconds"] for u in usage), 1)},
                   "matches": matches, "notLogged": unlogged, "byLabel": usage}
    seven.write(HERE / "results.json", {
        "experiment": EXPERIMENT, "branch": "utkarsh/shot-placement", "title": extra["title"], "question": extra["question"], "caveat": extra["caveat"],
        "headline": headline,
        "simulations": simulations, "panels": panels, "matches": extra["matches"], "cause": extra["cause"], "defaultOn": extra["defaultOn"],
        "seeds": {"final": final["seeds"], "validation": v2["seeds"], "split": "experiment 07's block at unused offsets"},
        "arms": {name: {"label": ARMS[name]["label"], "brain": ARMS[name]["brain"], "weights": LEARNED if name == "learned" else None} for name in ARMS},
        "iterations": extra["iterations"]})

    # The ladder: every rung on the same validation chances, familiar condition, leg limit on. Rates per 1,000 chances.
    a1, a2 = v1["legs"]["legal"]["panels"]["familiar"]["arms"], v2["legs"]["legal"]["panels"]["familiar"]["arms"]
    for name in ("hand-written", "learned"):
        if a1[name]["directGoals"] != a2[name]["directGoals"]:
            raise RuntimeError(f"The {name} arm changed between the two validation runs")
    count = a2["hand-written"]["chances"]

    def rung(id_, label, kind, step, arm, **more):
        lo, hi = seven.wilson(arm["directGoals"], count)
        return {"id": id_, "label": label, "kind": kind, "step": step, "elo": round(1000 * arm["directGoals"] / count, 1), "lo": round(1000 * lo, 1),
                "hi": round(1000 * hi, 1), "games": count, "directGoals": arm["directGoals"], "goals": arm["goals"], "shotSpeed": arm["shotSpeed"],
                "legLimit": True, **({"throughKeeper": arm["throughKeeper"], "directClearOfKeeper": arm["directClearOfKeeper"]} if "throughKeeper" in arm else {}), **more}

    entries = [rung("hand-written", ARMS["hand-written"]["label"], "baseline", 0, a2["hand-written"]),
               rung("iteration-1", "Contact placed", "checkpoint", 1, a1["placed"], commit=v1["commit"], brain=ARMS["placed"]["brain"],
                    note="The option at iteration 1: the contact is placed, the accuracy margin is still 0.10 rad."),
               rung("iteration-2", ARMS["placed"]["label"], "final", 2, a2["placed"], commit=v2["commit"], brain=ARMS["placed"]["brain"],
                    note="The option as shipped: the contact is placed and the accuracy margin is 0.05 rad."),
               rung("learned", ARMS["learned"]["label"], "opponent", 2, a2["learned"], spec="../07-finishing-vs-keeper/weights/final-legal.json")]
    seven.write(HERE / "ladder.json", {
        "experiment": EXPERIMENT, "title": "Conversion ladder (not Elo): direct goals per 1,000 chances against a keeper", "env": "drill",
        "xLabel": "Iteration", "metric": "direct goals per 1,000 chances", "mode": "conversion",
        "note": "The elo, lo and hi fields hold direct goals per 1,000 chances and a 95% Wilson interval, not Elo. Every rung is scored on the same "
                f"{count} validation chances, familiar condition, keeper present, leg limit on. The iteration 1 rung was scored at its own commit. "
                "The learned finisher is experiment 07's frozen forward, a reference and not something built here. results.json has the rates on the final chances.",
        "anchor": {"id": "hand-written", "elo": entries[0]["elo"]}, "learnerLabel": ARMS["placed"]["label"],
        "seeds": {"first": v2["seeds"][0], "last": v2["seeds"][1], "count": count}, "games": 4 * count, "entries": entries})
    print(json.dumps(headline, indent=1))


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("evaluate")
    e.add_argument("--split", required=True)
    e.add_argument("--offset", type=int, required=True)
    e.add_argument("--count", type=int, required=True)
    e.add_argument("--conditions", default=",".join(CONDITIONS))
    e.add_argument("--legs", default="legal,unlimited")
    e.add_argument("--arms", default=",".join(ARMS))
    e.add_argument("--label", default="")
    e.add_argument("--list", type=int, default=0)
    e.add_argument("--out", required=True)
    reuse = e.add_mutually_exclusive_group()
    reuse.add_argument("--save-trials", type=Path, help="save all raw outcomes before summarizing (new gzip file)")
    reuse.add_argument("--from-trials", type=Path, help="summarize a matching archive without simulating")
    m = sub.add_parser("media")
    m.add_argument("--count", type=int, default=600)
    m.add_argument("--offset", type=int, default=5_000_000)
    m.add_argument("--out")  # default: artifacts/rl-showcase/<experiment>/replays in the main checkout
    sub.add_parser("results")
    args = p.parse_args()
    {"evaluate": evaluate, "media": media, "results": results}[args.cmd](args)


if __name__ == "__main__":
    main()
