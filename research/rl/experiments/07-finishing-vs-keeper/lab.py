"""Finishing against a keeper: audit, train, evaluate, ladder and clips.

One Node process (drill.ts) simulates every chance. This file only asks it
for chances, runs the shared PPO trainer on what comes back and writes the
small JSON files the report quotes. Run from the repository root:

    py=research/intelligence/.venv/bin/python
    lab=research/rl/experiments/07-finishing-vs-keeper/lab.py
    "$py" "$lab" audit
    "$py" "$lab" train --name legal-r1 --limit 1 --stages alone:40,familiar:80

REPORT.md lists every command that was run, in order.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
sys.path.insert(0, str(REPO / "research/rl/train"))

from bridge import seeds  # noqa: E402

EXPERIMENT = "07-finishing-vs-keeper"
ARTIFACTS = REPO / "artifacts/rl" / EXPERIMENT
USAGE = HERE / "logs/usage.jsonl"
HELD_OUT = ["keeper-on-line", "keeper-far-out", "defender-close"]
BUDGET = 7.556666666665478  # m/s, checked against drill.ts when a worker starts
SHOWCASE = Path("artifacts/rl-showcase") / EXPERIMENT / "replays"  # in the main checkout, where the renderer looks


def main_checkout() -> Path:
    """The main checkout, also from inside a git worktree. Recordings left there survive a deleted worktree."""
    common = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=REPO,
                            capture_output=True, text=True).stdout.strip()
    return Path(common).parent if common else REPO


class Drill:
    """The one simulation worker this experiment is allowed."""

    def __init__(self, label: str):
        self.label = label
        # One process under `nice`, like every other simulation worker on the shared machine.
        self.proc = subprocess.Popen(["nice", "-n", "10", "node", "--no-warnings", str(HERE / "drill.ts")], cwd=REPO,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        self.next = 0
        self.chances = 0
        self.seconds = 0.0
        self.decisions = 0
        self.cpu = 0.0
        self.started = time.time()
        self.spec = self.call("spec")
        if abs(self.spec["budget"] - BUDGET) > 1e-9:
            raise RuntimeError("The leg budget in drill.ts changed")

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

    def run(self, seed_list: list[int], arm: dict, limit: bool, condition: str = "familiar", collect: bool = False,
            noise: int = 0, chunk: int = 256) -> list[dict]:
        out: list[dict] = []
        for at in range(0, len(seed_list), chunk):
            out += self.call("run", seeds=seed_list[at:at + chunk], arm=arm,
                             options={"limit": limit, "condition": condition, "collect": collect, "noise": noise})
        self.chances += len(out)
        self.seconds += sum(r["seconds"] for r in out)
        self.decisions += sum(r["decisions"] for r in out)
        return out

    def summarize(self, diffs: list[float]) -> dict:
        return self.call("summarize", diffs=diffs)

    def close(self):
        USAGE.parent.mkdir(parents=True, exist_ok=True)
        with USAGE.open("a") as f:
            f.write(json.dumps({"label": self.label, "chances": self.chances, "simulatedSeconds": round(self.seconds, 1),
                                "decisions": self.decisions, "workerCpuSeconds": round(self.cpu, 1),
                                "wallSeconds": round(time.time() - self.started, 1)}) + "\n")
        try:
            self.proc.stdin.close()
        except OSError:
            pass
        self.proc.terminate()
        try:
            self.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.proc.kill()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


ORDINARY = {"kind": "ordinary"}


def learned(path: Path | str) -> dict:
    return {"kind": "learned", "policy": {"net": json.loads(Path(path).read_text())["net"]}}


def describe(results: list[dict]) -> dict:
    """Totals for one arm on one set of chances."""
    n = len(results)
    shots = [r for r in results if r["bootSpeed"] >= 6]
    strikes = sum(r["strikes"] for r in results)
    ends: dict[str, int] = {}
    for r in results:
        ends[r["end"]] = ends.get(r["end"], 0) + 1
    mean = lambda rows, key: round(sum(r[key] for r in rows) / len(rows), 3) if rows else None  # noqa: E731
    runs = sorted(r["run"] for r in shots)
    spread = [round(runs[min(len(runs) - 1, int(q * len(runs)))], 2) for q in (.1, .5, .9)] if runs else None
    # If contact bursts pumped speed into the ball, goals from chances with a burst would be faster.
    scored_with = [r for r in results if r["direct"] and r["bursts"]]
    scored_without = [r for r in results if r["direct"] and not r["bursts"]]
    return {"chances": n, "directGoals": sum(r["direct"] for r in results), "goals": sum(r["goal"] for r in results),
            "firstContacts": sum(r["first"] for r in results), "poweredStrikes": strikes,
            "strikesInBudget": sum(r["inBudget"] for r in results),
            "shareInBudget": round(sum(r["inBudget"] for r in results) / strikes, 4) if strikes else None,
            "shareInStrictBudget": round(sum(r["inStrict"] for r in results) / strikes, 4) if strikes else None,
            "shots": len(shots), "shotsInBudget": sum(1 for r in shots if r["bootSpeed"] - r["run"] <= BUDGET + 1e-9), "shotSpeed": mean(shots, "shotSpeed"), "bootSpeed": mean(shots, "bootSpeed"),
            "runAtShot": mean(shots, "run"), "runAtShotSpread": spread,  # 10th, 50th and 90th percentile
            "shotsRunningOver2": sum(1 for r in shots if r["run"] > 2), "shotRange": mean(shots, "shotRange"),
            "keeperTouched": sum(1 for r in results if r["keeperTouch"]), "ends": ends,
            "directGoalBallSpeed": {"withBurst": mean(scored_with, "shotSpeed"), "withoutBurst": mean(scored_without, "shotSpeed")},
            "flags": {"contactBursts": sum(r["bursts"] for r in results), "chancesWithBurst": sum(1 for r in results if r["bursts"]),
                      "directGoalsWithBurst": sum(1 for r in results if r["bursts"] and r["direct"]), "repeatStrikes": sum(r["repeats"] for r in results),
                      "outside": round(max(r["outside"] for r in results), 3)}}


def paired(drill: Drill, a: list[dict], b: list[dict], key: str = "direct") -> dict:
    """Arm a minus arm b on the same chances, one chance per seed."""
    assert [r["seed"] for r in a] == [r["seed"] for r in b]
    s = drill.summarize([x[key] - y[key] for x, y in zip(a, b)])
    return {"metric": key, "n": s["n"], "delta": round(s["mean"], 5), "ci95": [round(v, 5) for v in s["ci95"]],
            "boot95": [round(v, 5) for v in s["boot95"]], "gained": s["gained"], "equal": s["equal"], "lost": s["lost"],
            "signP": round(s["signP"], 5), "verdict": s["verdict"]}


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=1) + "\n")
    os.replace(tmp, path)


# ---------------------------------------------------------------- audit

def audit(args):
    """Before any training: how much of today's finishing needs more leg than the trial leg has?"""
    dev = seeds(EXPERIMENT, "train", args.count, 40_000_000)  # development chances, never trained on
    archive = json.loads((REPO / "research/intelligence/finishing-004/open-play.json").read_text())
    best = max(archive["match"], key=lambda fit: fit["validation"])
    old = {"kind": "archived", "actor": best["actor"]}
    out = {"seeds": [dev[0], dev[-1]], "condition": "familiar", "budget": None, "arms": {}, "paired": {}}
    with Drill("audit") as drill:
        out["budget"] = {"relativeSpeed": drill.spec["budget"], "atBootPosition": drill.spec["strict"], "leg": drill.spec["leg"]}
        runs = {}
        for name, arm, limit in [("ordinary, no limit", ORDINARY, False), ("archived 004 forward, no limit", old, False),
                                 ("ordinary, leg limit", ORDINARY, True), ("archived 004 forward, leg limit", old, True)]:
            runs[name] = drill.run(dev, arm, limit)
            out["arms"][name] = describe(runs[name])
            print(name, json.dumps(out["arms"][name]), flush=True)
        for a, b in [("archived 004 forward, no limit", "ordinary, no limit"), ("ordinary, leg limit", "ordinary, no limit"),
                     ("archived 004 forward, leg limit", "ordinary, leg limit"),
                     ("archived 004 forward, leg limit", "archived 004 forward, no limit")]:
            out["paired"][f"{a} minus {b}"] = paired(drill, runs[a], runs[b])
    write(HERE / "audit.json", out)


# ---------------------------------------------------------------- train

def train(args):
    import torch
    from torch import nn
    from ppo import PPO, collect, from_json, mlp, to_json

    torch.manual_seed(args.seed)
    out = HERE / "weights" / args.name
    out.mkdir(parents=True, exist_ok=True)
    log = HERE / "logs" / f"train-{args.name}.jsonl"
    limit = bool(args.limit)
    with Drill(f"train {args.name}") as drill:
        spec = drill.spec

        class Symmetric(nn.Module):
            """The policy averaged with its mirror image. forward.ts computes the same thing."""

            def __init__(self, net):
                super().__init__()
                self.net = net
                self.register_buffer("mo", torch.tensor(spec["mirrorObs"] + [1.] * (width - spec["obs"]), dtype=torch.float32))
                self.register_buffer("ma", torch.tensor(spec["mirrorAct"], dtype=torch.float32))

            def forward(self, x):
                return .5 * (self.net(x) + self.ma * self.net(x * self.mo))

        # With --body the forward also senses its own boot and stride (see forward.ts).
        width = spec["obs"] + (spec["body"] if args.body else 0)
        net = from_json(json.loads(Path(args.init).read_text())["net"]) if args.init else mlp([width, args.hidden, args.hidden, spec["act"]], last_scale=0.)
        if net[0].in_features < width:
            # Widen a saved forward with zero weights on the new inputs: it starts as exactly the same player.
            wide = nn.Linear(width, net[0].out_features)
            with torch.no_grad():
                wide.weight.zero_()
                wide.weight[:, :net[0].in_features] = net[0].weight
                wide.bias.copy_(net[0].bias)
            net[0] = wide
        width = net[0].in_features
        actor, critic = Symmetric(net), mlp([width, args.hidden, args.hidden, 1])
        learner = PPO(actor, critic, head="gaussian", lr=args.lr, critic_lr=1e-3, gamma=.99, lam=.95, epochs=args.epochs,
                      minibatch=2048, hz=20, seed=args.seed)
        select = seeds(EXPERIMENT, "selection", args.select)
        stages = [s.split(":") for s in args.stages.split(",")]  # condition:updates
        plan = [name for name, count in stages for _ in range(int(count))]
        shape = [float(w) for w in args.shape.split(",")]
        start = args.start
        if start:
            # A checkpoint holds only the actor: the critic, the optimiser state and the
            # sampling stream are not saved, so a resumed run would not be the same run.
            raise SystemExit("--start cannot restore the critic or the optimiser; train again from update 0")
        if start == 0 and log.exists():
            log.unlink()

        def checkpoint(update: int, row: dict):
            path = out / f"u{update:04d}.json"
            write(path, {"experiment": EXPERIMENT, "name": args.name, "update": update, "limit": limit, "net": to_json(net)})
            results = drill.run(select, learned(path), limit)
            d = describe(results)
            row.update(selectDirect=d["directGoals"], selectGoals=d["goals"], selectChances=d["chances"], selectShotSpeed=d["shotSpeed"],
                       selectFirst=d["firstContacts"], selectShareInBudget=d["shareInBudget"])

        if start == 0:
            row = {"update": 0, "stage": "start"}
            checkpoint(0, row)
            with log.open("a") as f:
                f.write(json.dumps(row) + "\n")
            print(json.dumps(row), flush=True)
        for update in range(start + 1, len(plan) + 1):
            stage = plan[update - 1]
            scale = args.std0 + (args.std1 - args.std0) * (update - 1) / max(1, len(plan) - 1)
            std = [round(scale * w, 5) for w in shape]  # less noise on facing and swing, where it breaks the strike
            batch_seeds = seeds(EXPERIMENT, "train", args.batch, args.offset + (update - 1) * args.batch)
            policy = {"kind": "learned", "policy": {"net": to_json(net), "std": std}}
            results = drill.run(batch_seeds, policy, limit, stage, collect=True, noise=args.seed * 100_000 + update)
            # A continued round starts with a new value estimate. For the first `warm` updates only that learns.
            learner.opt.param_groups[0]["lr"] = 0. if update <= args.warm else args.lr
            spent = time.process_time()
            stats = learner.update(collect(results), std=std)
            spent = time.process_time() - spent  # the trainer's own processor time for this update
            if stats["logp_error"] > 1e-3:
                raise RuntimeError(f"The TypeScript and torch policies disagree: {stats['logp_error']}")
            row = {"update": update, "stage": "value only" if update <= args.warm else stage, "std": std, "chances": len(results),
                   "goals": sum(r["goal"] for r in results), "direct": sum(r["direct"] for r in results),
                   "steps": stats["steps"], "kl": round(stats["kl"], 5), "explained": round(stats["explained"], 3),
                   "logpError": stats["logp_error"], "seeds": [batch_seeds[0], batch_seeds[-1]], "trainerCpuSeconds": round(spent, 2)}
            # `touch weights/<name>/STOP` ends a run cleanly after the current update.
            stop = (out / "STOP").exists()
            if update % args.every == 0 or update == len(plan) or stop:
                checkpoint(update, row)
            with log.open("a") as f:
                f.write(json.dumps(row) + "\n")
            print(json.dumps(row), flush=True)
            if stop:
                break


# ---------------------------------------------------------------- evaluate

def evaluate(args):
    """Every arm on the same chances. Paired differences are per chance."""
    arms = json.loads(args.arms)  # name -> {"weights": path | null, "limit": bool}
    seed_list = seeds(EXPERIMENT, args.split, args.count, args.offset)
    out = {"split": args.split, "seeds": [seed_list[0], seed_list[-1]], "panels": {}}
    with Drill(f"evaluate {args.split} {args.label}") as drill:
        every = {}
        for condition in args.conditions.split(","):
            runs = every[condition] = {
                name: drill.run(seed_list, learned(HERE / a["weights"]) if a.get("weights") else ORDINARY, a["limit"], condition)
                for name, a in arms.items()}
            for rows in runs.values():
                for r in rows:  # the strict count for the exploit audit, per arm: an arm's own chance with a contact burst scores nothing for that arm
                    r["clean"] = 0 if r["bursts"] else r["direct"]
            panel = {"arms": {name: describe(rows) for name, rows in runs.items()}, "paired": {}}
            for pair in args.pairs.split(","):
                a, b = pair.split(">")
                row = panel["paired"][f"{a} minus {b}"] = {"direct": paired(drill, runs[a], runs[b]), "goals": paired(drill, runs[a], runs[b], "goal"),
                                                           "directWithoutBursts": paired(drill, runs[a], runs[b], "clean")}
                if args.list:  # seed and the second the goal went in
                    row["gainedSeeds"] = [[x["seed"], round(x["seconds"], 2)] for x, y in zip(runs[a], runs[b]) if x["direct"] > y["direct"]][:args.list]
                    row["lostSeeds"] = [[y["seed"], round(y["seconds"], 2)] for x, y in zip(runs[a], runs[b]) if x["direct"] < y["direct"]][:args.list]
            out["panels"][condition] = panel
            print(condition, json.dumps(panel), flush=True)
        # One pooled row over the held-out conditions: average the conditions
        # that share a seed first, so one chance is one independent unit.
        pooled = [c for c in args.conditions.split(",") if c in HELD_OUT]
        if len(pooled) > 1:
            out["pooledHeldOut"] = {"conditions": pooled, "chances": len(seed_list) * len(pooled)}
            for pair in args.pairs.split(","):
                a, b = pair.split(">")
                for key in ("direct", "goal", "clean"):
                    diffs = [sum(every[c][a][i][key] - every[c][b][i][key] for c in pooled) / len(pooled) for i in range(len(seed_list))]
                    s = drill.summarize(diffs)
                    out["pooledHeldOut"][f"{a} minus {b} ({key})"] = {
                        "n": s["n"], "delta": round(s["mean"], 5), "ci95": [round(v, 5) for v in s["ci95"]],
                        "boot95": [round(v, 5) for v in s["boot95"]], "gained": s["gained"], "equal": s["equal"], "lost": s["lost"],
                        "verdict": s["verdict"], a: sum(r[key] for c in pooled for r in every[c][a]),
                        b: sum(r[key] for c in pooled for r in every[c][b])}
            print("pooled", json.dumps(out["pooledHeldOut"]), flush=True)
    write(Path(args.out) if os.path.isabs(args.out) else HERE / args.out, out)


# ---------------------------------------------------------------- select, freeze, ladder

SELECTION = HERE / "logs/selection.json"


def checkpoints(runs: str):
    """Every checkpoint in a chain of training rounds, with cumulative update counts and the score logged in training."""
    found, step0 = [], 0
    for order, name in enumerate(runs.split(",")):
        rows = [json.loads(line) for line in (HERE / "logs" / f"train-{name}.jsonl").read_text().splitlines()]
        last = 0
        for row in rows:
            if "selectDirect" not in row:
                continue
            if not (step0 and row["update"] == 0):  # a later round's update 0 is the previous round's last checkpoint
                found.append({"run": name, "order": order, "update": row["update"], "step": step0 + row["update"],
                              "weights": f"weights/{name}/u{row['update']:04d}.json", "directGoals": row["selectDirect"],
                              "goals": row["selectGoals"], "chances": row["selectChances"]})
            last = max(last, row["update"])
        step0 += last
    return found


def select(args):
    """Score every checkpoint of both arms on the whole registered selection range.
    Resumable: each score is written as soon as it is known and never recomputed."""
    chances = seeds(EXPERIMENT, "selection", args.count)
    out = json.loads(SELECTION.read_text()) if SELECTION.exists() else {
        "seeds": [chances[0], chances[-1]], "count": len(chances), "condition": "familiar", "fixed": {}, "checkpoints": {}}
    if out["count"] != len(chances):
        raise RuntimeError("logs/selection.json was scored on a different number of chances")
    with Drill("select") as drill:
        for name, limit in (("ordinary", True), ("ordinary-unlimited", False)):
            if name not in out["fixed"]:
                out["fixed"][name] = {"legLimit": limit, **describe(drill.run(chances, ORDINARY, limit))}
                write(SELECTION, out)
        for arm, runs, limit in (("legal", args.legal_runs, True), ("unlimited", args.unlimited_runs, False)):
            for c in checkpoints(runs):
                if c["weights"] in out["checkpoints"]:
                    continue
                results = drill.run(chances, learned(HERE / c["weights"]), limit)
                # The score logged during training must come back exactly from the saved weights.
                again = sum(r["direct"] for r in results[:c["chances"]])
                if again != c["directGoals"]:
                    raise RuntimeError(f"{c['weights']}: {again} direct goals now, {c['directGoals']} logged in training on the same chances")
                out["checkpoints"][c["weights"]] = {"arm": arm, "run": c["run"], "update": c["update"], "step": c["step"],
                                                    "legLimit": limit, **describe(results)}
                write(SELECTION, out)
                print(c["weights"], out["checkpoints"][c["weights"]]["directGoals"], flush=True)


def scored(runs: str) -> list[dict]:
    table = json.loads(SELECTION.read_text())["checkpoints"]
    return [{"weights": c["weights"], **table[c["weights"]]} for c in checkpoints(runs)]


def freeze(args):
    """The rule, fixed before any final score: most direct goals on the selection chances,
    then most goals, then the latest checkpoint."""
    import shutil
    table = json.loads(SELECTION.read_text())
    frozen = {"rule": "Most direct goals on the selection chances, then most goals, then the latest checkpoint.",
              "selection": {"seeds": table["seeds"], "count": table["count"]}}
    for arm, runs in (("legal", args.legal_runs), ("unlimited", args.unlimited_runs)):
        best = max(scored(runs), key=lambda c: (c["directGoals"], c["goals"], c["step"]))
        shutil.copyfile(HERE / best["weights"], HERE / f"weights/final-{arm}.json")
        frozen[arm] = {"frozenAs": f"weights/final-{arm}.json", "from": best["weights"], "runs": runs, "step": best["step"],
                       "directGoals": best["directGoals"], "goals": best["goals"], "chances": best["chances"]}
    write(HERE / "weights/frozen.json", frozen)
    print(json.dumps(frozen))


def wilson(k: int, n: int) -> tuple[float, float]:
    z = 1.96
    p = k / n
    centre, half = (p + z * z / (2 * n)) / (1 + z * z / n), z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** .5) / (1 + z * z / n)
    return centre - half, centre + half


def ladder(args):
    """Conversion over PPO updates on the selection chances, with fixed rungs. Values are direct goals per 1,000 chances.
    No simulation here: every number comes from logs/selection.json."""
    table = json.loads(SELECTION.read_text())
    frozen = json.loads((HERE / "weights/frozen.json").read_text())

    def entry(ident, label, kind, step, d, weights=None):
        lo, hi = wilson(d["directGoals"], d["chances"])
        return {"id": ident, "label": label, "kind": kind, "step": step, "elo": round(1000 * d["directGoals"] / d["chances"], 1),
                "lo": round(1000 * lo, 1), "hi": round(1000 * hi, 1), "games": d["chances"], "directGoals": d["directGoals"],
                "goals": d["goals"], "shotSpeed": d["shotSpeed"], "shareInBudget": d["shareInBudget"], "legLimit": d["legLimit"],
                **({"spec": weights} if weights else {})}

    entries = [entry("ordinary", "Hand-written", "baseline", 0, table["fixed"]["ordinary"]),
               entry("ordinary-unlimited", "Hand-written, unlimited leg", "opponent", 0, table["fixed"]["ordinary-unlimited"]),
               entry("unlimited", "Learned, unlimited leg", "opponent", 0, table["checkpoints"][frozen["unlimited"]["from"]],
                     "weights/final-unlimited.json")]
    # The climb ends at the frozen forward. Checkpoints after it scored lower and are listed, not drawn.
    after = []
    for c in scored(frozen["legal"]["runs"]):
        if c["weights"] == frozen["legal"]["from"]:
            entries.append(entry("final", "Legal finisher, frozen", "final", c["step"], c, "weights/final-legal.json"))
        else:
            (after if c["step"] > frozen["legal"]["step"] else entries).append(
                entry(f"{c['run']}-u{c['update']:04d}", f"Update {c['step']}", "checkpoint", c["step"], c, c["weights"]))
    ablation = [entry(f"{c['run']}-u{c['update']:04d}", f"Unlimited leg, update {c['step']}", "checkpoint", c["step"], c, c["weights"])
                for c in scored(frozen["unlimited"]["runs"])]
    write(HERE / "ladder.json", {
        "experiment": EXPERIMENT, "title": "Conversion ladder (not Elo): direct goals per 1,000 chances against a keeper",
        "env": "drill", "xLabel": "PPO updates", "metric": "direct goals per 1,000 chances", "mode": "conversion",
        "note": "The elo, lo and hi fields hold direct goals per 1,000 chances and a 95% Wilson interval, not Elo. "
                f"Every rung is scored on the same {table['count']} selection chances with the keeper present. "
                "Rungs marked legLimit false play without the leg limit. The ablation list is the unlimited forward's own climb. "
                "The frozen forward is the best checkpoint on these same chances, so its rung flatters it: results.json has its rate on the final starts. "
                "Checkpoints trained after the frozen one are in `after`.",
        "anchor": {"id": "ordinary", "elo": entries[0]["elo"]}, "learnerLabel": "Legal finisher",
        "seeds": {"first": table["seeds"][0], "last": table["seeds"][1], "count": table["count"]},
        "games": table["count"] * (len(entries) + len(after) + len(ablation) - 1), "entries": entries, "after": after, "ablation": ablation})
    print(json.dumps([[e["id"], e["step"], e["elo"]] for e in entries]))


# ---------------------------------------------------------------- probe

def probe(args):
    """What a constant lean on one correction does around a saved policy. A diagnostic, never a forward to ship."""
    base = json.loads((HERE / args.weights).read_text())["net"]
    chances = seeds(EXPERIMENT, "validation", args.count)
    limit = bool(args.limit)
    out = {"weights": args.weights, "legLimit": limit, "condition": "familiar", "seeds": [chances[0], chances[-1]],
           "note": "lean is added to one raw output before the tanh: 1 is 76% of the largest correction.", "rows": []}
    with Drill(f"probe {args.label}") as drill:
        keep = ("directGoals", "goals", "firstContacts", "shots", "shotSpeed", "bootSpeed", "runAtShot", "runAtShotSpread",
                "shotsRunningOver2", "shotRange", "keeperTouched", "ends")
        reference = drill.run(chances, {"kind": "learned", "policy": {"net": base}}, limit)
        d = describe(reference)
        out["rows"].append({"output": "none", "lean": 0, **{k: d[k] for k in keep}})
        print(json.dumps(out["rows"][-1]), flush=True)
        for output, name in ((0, "step towards goal"), (3, "swing")):
            for lean in [float(x) for x in args.leans.split(",")]:
                net = json.loads(json.dumps(base))
                net["layers"][-1]["b"][output] += lean
                rows = drill.run(chances, {"kind": "learned", "policy": {"net": net}}, limit)
                d = describe(rows)
                row = {"output": name, "lean": lean, **{k: d[k] for k in keep}, "pairedDirect": paired(drill, rows, reference)}
                out["rows"].append(row)
                print(json.dumps(row), flush=True)
    write(HERE / args.out, out)


# ---------------------------------------------------------------- media

def media(args):
    """Pick demo chances where the arms visibly differ and write their replays for the renderer."""
    demo = seeds(EXPERIMENT, "demo", args.count)
    legal, unlimited = learned(HERE / args.legal), learned(HERE / args.unlimited)
    # Labels are the scoreboard names in the rendered clip, so they stay short.
    arms = {"ordinary": (ORDINARY, True, "Hand-written"), "unlimited": (unlimited, False, "Unlimited leg"),
            "legal": (legal, True, "Legal finisher")}
    out = Path(args.out) if args.out else main_checkout() / SHOWCASE
    out.mkdir(parents=True, exist_ok=True)
    with Drill("media") as drill:
        runs = {name: {r["seed"]: r for r in drill.run(demo, arm, limit)} for name, (arm, limit, _) in arms.items()}
        chance = {seed: drill.call("chance", seed=seed, condition="familiar") for seed in demo}
        alone = lambda seed: len(chance[seed]["players"]) == 2  # noqa: E731
        o, u, l = runs["ordinary"], runs["unlimited"], runs["legal"]
        pick = {}
        # The same chance three ways: the ordinary shot is saved, both learned forwards score, and the unlimited one needed an illegal swing.
        three = [s for s in demo if alone(s) and not o[s]["goal"] and o[s]["keeperTouch"] and o[s]["bootSpeed"] >= 6
                 and u[s]["direct"] and l[s]["direct"] and u[s]["strikes"] > u[s]["inBudget"]]
        three.sort(key=lambda s: -(l[s]["run"] + .3 * l[s]["shotRange"]))
        pick["same-chance"] = three[0] if three else None
        import gzip

        def events(seed, arm):
            """What happened on one chance, read from a scratch recording."""
            path = ARTIFACTS / "scratch-clip.json.gz"
            drill.call("record", seed=seed, arm=arm, options={"limit": True, "condition": "familiar"}, label="scratch", out=str(path))
            found = json.loads(gzip.open(path, "rt").read())["events"]
            path.unlink()
            return found

        def flight(seed):
            """Seconds the ordinary player's shot travels before the keeper reaches it."""
            found = events(seed, ORDINARY)
            shots = [e["time"] for e in found if e.get("player") == "home-9" and e["kind"] == "strike" and e.get("action") == "shoot"]
            reached = [e["time"] for e in found if shots and e.get("player") == "away-1" and e["kind"] in ("touch", "strike") and e["time"] > shots[-1]]
            return reached[0] - shots[-1] if reached else 0.

        # A plain save: one real shot from range that travels before the keeper takes it, and nobody scrambles over the ball.
        saves = [s for s in demo if alone(s) and o[s]["end"] == "keeper" and o[s]["shotSpeed"] >= 10 and o[s]["shotRange"] > 9
                 and not o[s]["bursts"] and s != pick["same-chance"]]
        saves.sort(key=lambda s: (o[s]["touches"], o[s]["seconds"]))
        saves = sorted(saves[:24], key=lambda s: -flight(s))
        pick["keeper-save"] = saves[0] if saves else None

        # A finish into the corner: of the legal forward's goals from range that the ordinary player did not score,
        # the one that crossed the line nearest a post.
        def crossing(seed):
            return next((abs(e["position"]["y"]) for e in events(seed, legal) if e["kind"] == "goal"), 0.)

        corners = [s for s in demo if l[s]["direct"] and not o[s]["goal"] and l[s]["shotRange"] > 10 and s != pick["same-chance"]]
        corners.sort(key=lambda s: -l[s]["shotRange"])
        corners = sorted(corners[:16], key=lambda s: -crossing(s))
        pick["corner-finish"] = corners[0] if corners else None
        pressed = [s for s in demo if not alone(s) and l[s]["direct"] and not o[s]["goal"]]
        pressed.sort(key=lambda s: -l[s]["shotSpeed"])
        pick["under-pressure"] = pressed[0] if pressed else None
        worse = [s for s in demo if o[s]["direct"] and not l[s]["goal"]]
        pick["learned-worse"] = worse[0] if worse else None
        print("picked", json.dumps(pick), flush=True)

        def rec(clip, side, name, seed, caption, until):
            arm, limit, label = arms[name]
            path = out / f"{clip}.{side}.json.gz"
            path.unlink(missing_ok=True)  # a recording is never reused after the forward changes
            r = drill.call("record", seed=seed, arm=arm, options={"limit": limit, "condition": "familiar", "until": until}, label=label,
                           caption=caption, out=str(path))
            return {"label": label, "role": "learned" if name == "legal" else "reference", "arm": name, "legLimit": limit,
                    "weights": None if name == "ordinary" else (args.legal if name == "legal" else args.unlimited),
                    "recording": path.name, "goal": r["goal"], "direct": r["direct"], "end": r["end"], "decidedAt": round(r["seconds"], 2),
                    "shotSpeed": round(r["shotSpeed"], 2), "bootSpeed": round(r["bootSpeed"], 2), "runAtShot": round(r["run"], 2),
                    "strikesOutsideBudget": r["strikes"] - r["inBudget"]}

        clips = []
        # Both sides of a comparison are recorded to the same second: a second and a half after the later of the two is decided.
        window = lambda seed, *names: round(max(runs[n][seed]["seconds"] for n in names) + 1.5, 2)  # noqa: E731

        def compare(clip, seed, left, right, caption):
            if seed is None:
                return
            until = window(seed, left, right)
            clips.append({"id": clip, "kind": "compare", "env": "11v11", "seed": seed, "from": 0, "to": until,
                          "left": rec(clip, "left", left, seed, caption, until), "right": rec(clip, "right", right, seed, caption, until),
                          "caption": caption, "focus": ["home-9"]})

        def single(clip, seed, name, caption):
            if seed is None:
                return
            until = window(seed, name)
            clips.append({"id": clip, "kind": "single", "env": "11v11", "seed": seed, "from": 0, "to": until,
                          "left": rec(clip, "left", name, seed, caption, until), "caption": caption, "focus": ["home-9"]})

        s = pick["same-chance"]
        compare("same-chance-ordinary-vs-legal", s, "ordinary", "legal", "Same chance, same legal leg. The hand-written shot is saved. The learned forward scores.")
        compare("same-chance-unlimited-vs-legal", s, "unlimited", "legal", "Same chance. Left scores with a swing no leg can supply. Right scores inside the limit.")
        single("keeper-save", pick["keeper-save"], "ordinary", "The keeper saves the hand-written player's shot.")
        single("corner-finish", pick["corner-finish"], "legal", "The legal learned forward finishes inside the post.")
        compare("under-pressure", pick["under-pressure"], "ordinary", "legal", "A defender is chasing. The hand-written player loses the ball. The learned forward gets a shot away.")
        compare("learned-worse", pick["learned-worse"], "ordinary", "legal", "It is not always better. Here the hand-written player scores and the learned forward does not.")
    write(HERE / "media.json", {
        "experiment": EXPERIMENT, "ladder": "ladder.json",
        "note": "Drill clips. Each recording is the game's Replay shape with a meta header, written by `lab.py media` "
                "(not by cli.ts record, which plays whole matches and cannot play a drill chance). env is 11v11 because the chance is "
                "played on the full-size pitch. The recordings are `<clip id>.<side>.json.gz` in `replays`, a git-ignored folder under the "
                "main checkout, which is where the renderer looks first. Both sides of a comparison run to the same second, a second and "
                "a half after the later of the two chances is decided, so the frames after a goal show the restart. A chance lasts at "
                "most 8 s, so no clip is longer than 9.5 s.",
        "replays": str(SHOWCASE), "demoSeeds": [demo[0], demo[-1]], "clips": clips})


# ---------------------------------------------------------------- results

def results(args):
    """results.json from the final scores, the journal and the usage log. Nothing is simulated here."""
    load = lambda name: json.loads((HERE / name).read_text())  # noqa: E731
    have = lambda name: (HERE / name).exists()  # noqa: E731
    fam, held = load("logs/final-familiar.json"), load("logs/final-heldout.json")
    transfer = load("logs/transfer.json") if have("logs/transfer.json") else None
    usage = [json.loads(line) for line in USAGE.read_text().splitlines()]
    if have("logs/look.json"):
        usage.append(load("logs/look.json")["usage"])
    per100 = lambda x: round(100 * x, 2)  # noqa: E731
    UNIT = "per 100 chances"

    def row(label, panel, pair):
        a, b = pair.split(" minus ")
        d, n = panel["paired"][pair]["direct"], panel["arms"][a]["chances"]
        clean = panel["paired"][pair]["directWithoutBursts"]
        return {"opponent": label, "compares": pair, "unit": "direct goals " + UNIT, "games": n,
                "baseline": panel["arms"][b]["directGoals"], "learned": panel["arms"][a]["directGoals"],
                "delta": per100(d["delta"]), "ci95": [per100(x) for x in d["ci95"]], "boot95": [per100(x) for x in d["boot95"]],
                "gained": d["gained"], "equal": d["equal"], "lost": d["lost"], "verdict": d["verdict"],
                # The strict count: a chance with any contact burst scores nothing for either side.
                "withoutBursts": {k: [per100(x) for x in clean[k]] if isinstance(clean[k], list) else per100(clean[k]) for k in ("delta", "ci95", "boot95")}}

    familiar = fam["panels"]["familiar"]
    main = row("Familiar keeper and defender, final starts", familiar, "legal minus ordinary")
    names = {"keeper-on-line": "Held out: keeper starts on his line", "keeper-far-out": "Held out: keeper starts far out",
             "defender-close": "Held out: defender starts close"}
    panels = [main] + [row(names[c], held["panels"][c], "legal minus ordinary") for c in HELD_OUT]
    pool, strict = held["pooledHeldOut"]["legal minus ordinary (direct)"], held["pooledHeldOut"]["legal minus ordinary (clean)"]
    chances = held["pooledHeldOut"]["chances"]
    pooled = {"opponent": "Pooled held-out", "compares": "legal minus ordinary", "unit": "direct goals " + UNIT, "games": chances,
              "baseline": pool["ordinary"], "learned": pool["legal"],
              "delta": per100(pool["delta"]), "ci95": [per100(x) for x in pool["ci95"]], "boot95": [per100(x) for x in pool["boot95"]],
              **{k: pool[k] for k in ("gained", "equal", "lost", "verdict")}, "independentChances": pool["n"],
              "withoutBursts": {"delta": per100(strict["delta"]), "ci95": [per100(x) for x in strict["ci95"]], "boot95": [per100(x) for x in strict["boot95"]]}}
    panels.append(pooled)
    ablation = [row(label, familiar, pair) for label, pair in [
        ("Ablation: unlimited learned forward against the legal one", "unlimited minus legal"),
        ("Ablation: unlimited learned forward against the ordinary player, both unlimited", "unlimited minus ordinary-unlimited"),
        ("Ablation: the unlimited forward made to play on the legal leg, against the ordinary player", "unlimited-on-legal-leg minus ordinary"),
        ("Ablation: legal forward against the unlimited forward on the legal leg", "legal minus unlimited-on-legal-leg"),
        ("Ablation: what the limit costs the ordinary player", "ordinary minus ordinary-unlimited"),
        ("Ablation: legal learned forward against the ordinary player with an unlimited leg", "legal minus ordinary-unlimited")]]
    if transfer:
        g = transfer["goalDifference"]
        panels.append({"opponent": "Transfer: whole 3v3 minutes against the ordinary side", "compares": "learned side minus ordinary side, same openings",
                       "unit": "goal difference per game", "games": transfer["games"],
                       "baseline": transfer["totals"]["ordinary"]["goals"], "learned": transfer["totals"]["learned"]["goals"],
                       "delta": round(g["mean"], 4), "ci95": [round(v, 4) for v in g["ci95"]], "boot95": [round(v, 4) for v in g["boot95"]],
                       "gained": g["gained"], "equal": g["equal"], "lost": g["lost"], "verdict": g["verdict"], "independentChances": transfer["openings"]})

    # The registered rule: both intervals above zero on the familiar final starts and on the pooled held-out conditions.
    above = lambda d: d["ci95"][0] > 0 and d["boot95"][0] > 0  # noqa: E731
    below = lambda d: d["ci95"][1] < 0 and d["boot95"][1] < 0  # noqa: E731
    verdict = "win" if above(main) and above(pooled) else "loss" if below(main) and below(pooled) else "null"
    keep = ("chances", "directGoals", "goals", "firstContacts", "poweredStrikes", "strikesInBudget", "shareInBudget", "shots", "shotsInBudget",
            "shotSpeed", "bootSpeed", "runAtShot", "runAtShotSpread", "shotsRunningOver2", "shotRange", "keeperTouched", "ends",
            "directGoalBallSpeed", "flags")

    # Processor time. Lines logged before the worker measured its own processor time hold wall time inside the
    # worker, which a sleeping machine inflates: those are re-estimated at the rate measured on every later line.
    wall_timed = {"audit", "train legal-r1", "evaluate validation r1", "train unlimited", "train legal-r2", "evaluate validation r2",
                  "train unlimited-r2", "probe r2", "probe ordinary"}
    measured = [u for u in usage if u["label"] not in wall_timed]
    rate = sum(u["workerCpuSeconds"] for u in measured) / sum(u["chances"] for u in measured)
    worker = sum(u["chances"] * rate if u["label"] in wall_timed else u["workerCpuSeconds"] for u in usage)
    # The trainer's processor time was not logged during the rounds. It is estimated from one timed update of the same shape.
    trainer = None
    if have("logs/trainer-timing.json"):
        timing = load("logs/trainer-timing.json")
        steps = sum(json.loads(line).get("steps", 0) for log in sorted((HERE / "logs").glob("train-*.jsonl")) for line in log.read_text().splitlines())
        trainer = steps * timing["trainerCpuSeconds"] / timing["steps"]
    training = [u for u in usage if u["label"].startswith("train ")]
    checking = [u for u in usage if not u["label"].startswith("train ")]
    minutes = lambda rows: round(sum(u["simulatedSeconds"] for u in rows) / 60)  # noqa: E731
    played = transfer["games"] if transfer else 0
    out = {
        "experiment": EXPERIMENT, "branch": "utkarsh/finishing-vs-keeper",
        "title": "Finishing against a keeper with a leg that obeys its limits",
        "question": "With a goalkeeper in goal and every leg limited to 7.557 m/s relative to the runner, can a learned forward score more than the ordinary player?",
        "headline": {"metric": "Direct goals", "unit": UNIT, "higherIsBetter": True,
                     "baseline": per100(familiar["arms"]["ordinary"]["directGoals"] / main["games"]),
                     "learned": per100(familiar["arms"]["legal"]["directGoals"] / main["games"]),
                     "delta": main["delta"], "ci95": main["ci95"], "boot95": main["boot95"], "n": main["games"],
                     "gained": main["gained"], "lost": main["lost"], "verdict": verdict,
                     "measure": "direct goals per 100 chances: the ball crosses the goal line after only the forward touched it, keeper present, "
                                "every leg limited to 7.557 m/s relative to the runner",
                     "rule": "win needs the normal and bootstrap 95% intervals above zero on the familiar final starts and on the pooled held-out conditions"},
        "simulations": {"games": sum(u["chances"] for u in usage) + played,
                        "simulatedMinutes": minutes(usage) + played,
                        "decisions": sum(u["decisions"] for u in usage) + played * 60 * 20 * 6,
                        "cpuHours": round((worker + (transfer["cpuSeconds"] if transfer else 0) + (trainer or 0)) / 3600, 2),
                        "unit": "a game here is one chance of at most 8 s in the drill, or one 3v3 minute in the transfer check; "
                                "a decision is one player's request on one 20 Hz tick",
                        "training": {"games": sum(u["chances"] for u in training), "simulatedMinutes": minutes(training),
                                     "decisions": sum(u["decisions"] for u in training)},
                        "evaluation": {"games": sum(u["chances"] for u in checking) + played, "simulatedMinutes": minutes(checking) + played,
                                       "decisions": sum(u["decisions"] for u in checking) + played * 60 * 20 * 6},
                        "cpu": {"simulationWorkerSeconds": round(worker), "transferSeconds": transfer["cpuSeconds"] if transfer else None,
                                "trainerSecondsEstimated": round(trainer) if trainer is not None else None,
                                "note": "Worker time is processor time. The first nine usage lines were logged as wall time inside the worker, "
                                        "which a sleeping machine inflates, so they are re-estimated here at the per-chance rate measured on "
                                        "every later line. The trainer was not timed during the rounds: its figure is every training step "
                                        "times the per-step cost of one timed update. byLabel keeps the lines as logged."},
                        "notLogged": "About 30,000 chances of plumbing tests and timing runs before the usage log existed (an estimate), "
                                     "and 1,800 demo chances of a first burst check.",
                        "byLabel": usage},
        "panels": panels, "ablation": ablation,
        "arms": {"familiar": {name: {k: a[k] for k in keep} for name, a in familiar["arms"].items()},
                 **{c: {name: {k: a[k] for k in keep} for name, a in held["panels"][c]["arms"].items()} for c in HELD_OUT}},
        "examples": {"gained": familiar["paired"]["legal minus ordinary"].get("gainedSeeds"), "lost": familiar["paired"]["legal minus ordinary"].get("lostSeeds")},
        "frozen": load("weights/frozen.json"), "transfer": transfer,
        "iterations": load("iterations.json"),
    }
    write(HERE / "results.json", out)
    print(json.dumps(out["headline"]))
    print(json.dumps({k: v for k, v in out["simulations"].items() if k != "byLabel"}))


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="command", required=True)
    a = sub.add_parser("audit")
    a.add_argument("--count", type=int, default=2000)
    t = sub.add_parser("train")
    t.add_argument("--name", required=True)
    t.add_argument("--limit", type=int, required=True)
    t.add_argument("--stages", default="alone:50,familiar:100")
    t.add_argument("--batch", type=int, default=512)
    t.add_argument("--offset", type=int, default=0)  # into the train split
    t.add_argument("--seed", type=int, default=1)
    t.add_argument("--hidden", type=int, default=64)
    t.add_argument("--lr", type=float, default=3e-4)
    t.add_argument("--epochs", type=int, default=4)
    t.add_argument("--std0", type=float, default=.35)
    t.add_argument("--std1", type=float, default=.15)
    t.add_argument("--shape", default="1,1,.5,.5")  # relative noise on step along, step across, facing, swing
    t.add_argument("--every", type=int, default=10)
    t.add_argument("--select", type=int, default=1000)
    t.add_argument("--init")
    t.add_argument("--body", type=int, default=0)  # 1: add the own-body inputs
    t.add_argument("--warm", type=int, default=0)  # updates that fit only the value estimate, after --init
    t.add_argument("--start", type=int, default=0)
    e = sub.add_parser("evaluate")
    e.add_argument("--arms", required=True)
    e.add_argument("--pairs", required=True)
    e.add_argument("--split", required=True)
    e.add_argument("--count", type=int, required=True)
    e.add_argument("--offset", type=int, default=0)
    e.add_argument("--conditions", default="familiar")
    e.add_argument("--label", default="")
    e.add_argument("--list", type=int, default=0)
    e.add_argument("--out", required=True)
    for name in ("select", "freeze"):
        c = sub.add_parser(name)
        c.add_argument("--legal-runs", required=True)  # a chain of rounds, e.g. legal-r1,legal-r2
        c.add_argument("--unlimited-runs", required=True)
        if name == "select":
            c.add_argument("--count", type=int, default=1000)
    sub.add_parser("ladder")
    pr = sub.add_parser("probe")
    pr.add_argument("--weights", required=True)
    pr.add_argument("--limit", type=int, default=1)
    pr.add_argument("--leans", default="-0.5,-0.25,-0.1,0.1,0.25,0.5,1")
    pr.add_argument("--count", type=int, default=600)
    pr.add_argument("--label", default="")
    pr.add_argument("--out", required=True)
    sub.add_parser("results")
    m = sub.add_parser("media")
    m.add_argument("--legal", required=True)
    m.add_argument("--unlimited", required=True)
    m.add_argument("--count", type=int, default=600)
    m.add_argument("--out")  # default: artifacts/rl-showcase/<experiment>/replays in the main checkout
    args = p.parse_args()
    {"audit": audit, "train": train, "evaluate": evaluate, "select": select, "freeze": freeze, "ladder": ladder, "probe": probe, "media": media, "results": results}[args.command](args)


if __name__ == "__main__":
    main()
