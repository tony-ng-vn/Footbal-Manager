"""Everything after the registered expectation, in order, one simulation process at a time.

Each stage skips work that is already on disk, so the command can be run
again after an interruption. The final openings are scored exactly once:
`evidence/final.json` is never overwritten.

  OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 RL_WORKERS=1 research/intelligence/.venv/bin/python \
      research/rl/experiments/03-release-timing-ppo/pipeline.py
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
REL = str(HERE.relative_to(REPO))
EXP = "03-release-timing-ppo"
ART = REPO / "artifacts/rl" / EXP
SPECS, EVID, LOGS = HERE / "specs", HERE / "evidence", HERE / "logs"
SHOWCASE = Path("/Users/utkarsh/Desktop/github/Footbal-Manager/artifacts/rl-showcase") / EXP / "replays"
ENV = {**os.environ, "RL_WORKERS": "1", "OMP_NUM_THREADS": "1", "VECLIB_MAXIMUM_THREADS": "1"}
PY = sys.executable
PPO_ITERS, PPO_LADDER = 60, (10, 20, 30, 40, 50, 60)
PPO = f"ppo-iter-{PPO_ITERS:03d}"
CANDIDATES = [PPO, "fitted-m02", "fitted-m05", "rule-fit", "rule-es"]
N_SELECT, N_VALID, N_FINAL, CLIP_OPENINGS = 32, 32, 96, 800
W = {"goals": 1, "conceded": -1, "direct": .05, "turnovers": -.1}


def run(*cmd, capture=False):
    print("+", " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run([str(c) for c in cmd], cwd=REPO, env=ENV, check=True, capture_output=capture, text=True)


def cli(*args):
    run("node", "--no-warnings", "research/rl/core/cli.ts", *args)


def oracle(*args):
    run("node", "--no-warnings", f"{REL}/oracle.ts", *args)


def read(path):
    return json.loads(Path(path).read_text())


def write(path, data):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(data, indent=1) + "\n")


def lines(path):
    return [json.loads(line) for line in open(path) if line.strip()]


def paired(candidate, out, split, count, opponents="heldout", h2h=False, extra=()):
    if Path(out).exists():
        return
    args = ["paired", "--candidate", candidate, "--baseline", SPECS / "baseline.json", "--opponents", opponents,
            "--experiment", EXP, "--split", split, "--count", count, "--out", out, *extra]
    cli(*args, *(["--head-to-head"] if h2h else []))


def stage_ppo():
    out = ART / "ppo-r1"
    run(PY, f"{REL}/train.py", "--out", out, "--iters", PPO_ITERS, "--seeds", 24, "--bias", 2, "--lr", "1e-3", "--every", 2)
    for it in PPO_LADDER:
        shutil.copy(out / "specs" / f"iter-{it:03d}.json", SPECS / f"ppo-iter-{it:03d}.json")
    shutil.copy(out / "training.jsonl", LOGS / "ppo-r1-training.jsonl")


def stage_rule_es():
    out = ART / "rule-es"
    run(PY, f"{REL}/rule_es.py", "--out", out, "--generations", 10, "--population", 8, "--seeds", 6)
    last = sorted((out / "specs").glob("gen-*.json"))[-1]
    spec = read(last)
    spec["label"] = "rule-es"
    write(SPECS / "rule-es.json", spec)
    shutil.copy(out / "training.jsonl", LOGS / "rule-es-training.jsonl")


def stage_explore():
    # A path with the policy's own waits and no foresight: the PPO policy with 30% random choices.
    oracle("--mode", "policy", "--policy", SPECS / f"{PPO}.json", "--epsilon", .3, "--noise", 1, "--split", "train",
           "--offset", 30000000, "--count", 48, "--out", ART / "oracle/r2-explore.jsonl")


def stage_fit():
    go, explore = ART / "oracle/go-all.jsonl", ART / "oracle/r2-explore.jsonl"
    distill = f"{REL}/distill.py"
    for name, logs in (("cv-round0-full", [go]), ("cv-round2-own-path", [explore]), ("cv-round2-all", [go, explore])):
        if not (EVID / f"{name}.json").exists():
            run(PY, distill, "cv", "--logs", *logs, "--epochs", 200, "--out", EVID / f"{name}.json", capture=True)
    if not (EVID / "cv-round0-early.json").exists():
        run(PY, distill, "cv", "--logs", go, "--window", "early", "--epochs", 200, "--out", EVID / "cv-round0-early.json", capture=True)
    for margin, name in ((.02, "fitted-m02"), (.05, "fitted-m05")):
        if not (SPECS / f"{name}.json").exists():
            run(PY, distill, "fit", "--logs", go, explore, "--margin", margin, "--label", name, "--out", SPECS / f"{name}.json")
    if not (SPECS / "rule-fit.json").exists():
        result = run(PY, distill, "rule", "--logs", go, explore, "--label", "rule-fit", "--out", SPECS / "rule-fit.json", capture=True)
        write(EVID / "rule-fit.json", json.loads(result.stdout.strip().splitlines()[-1]))
    if not (EVID / "ceiling.json").exists():
        result = run(PY, f"{REL}/analyze.py", "ceiling", ART / "oracle/ceiling-all.jsonl", go, capture=True)
        (EVID / "ceiling.json").write_text(result.stdout)
    for name, log in (("room-baseline-path", go), ("room-own-path", explore)):
        result = run(PY, f"{REL}/analyze.py", "room", log, capture=True)
        (EVID / f"{name}.txt").write_text(result.stdout)


def stage_select():
    familiar = ",".join(str(SPECS / f"{o}.json") for o in ("baseline", "tight", "wide"))
    table = {}
    for name in CANDIDATES:
        out = ART / f"selection/{name}.json"
        paired(SPECS / f"{name}.json", out, "selection", N_SELECT, familiar)
        p = read(out)
        pooled = p["pooled"]
        acting = any(pooled[m]["gained"] + pooled[m]["lost"] for m in ("gd", "passes", "direct", "turnovers", "possession"))
        table[name] = {"gd": round(pooled["gd"]["mean"], 4), "ci95": [round(v, 4) for v in pooled["gd"]["ci95"]],
                       "gained": pooled["gd"]["gained"], "equal": pooled["gd"]["equal"], "lost": pooled["gd"]["lost"],
                       "direct": round(pooled["direct"]["mean"], 4), "turnovers": round(pooled["turnovers"]["mean"], 4),
                       "shots": round(pooled["shots"]["mean"], 4), "everDefers": bool(acting), "games": p["games"],
                       "panels": {q["opponent"]: round(q["diff"]["gd"]["mean"], 4) for q in p["panels"]}}
    acting = [n for n in CANDIDATES if table[n]["everDefers"]]
    chosen = max(acting, key=lambda n: table[n]["gd"]) if acting else CANDIDATES[0]
    if not (SPECS / "final.json").exists():
        spec = read(SPECS / f"{chosen}.json")
        spec["label"] = "learned release"
        write(SPECS / "final.json", spec)
        write(EVID / "selection.json", {
            "rule": "Among candidates that ever defer, freeze the highest pooled goal difference against baseline, tight and wide.",
            "openings": N_SELECT, "seeds": [350_000_000, 350_000_000 + N_SELECT - 1], "chosen": chosen, "candidates": table})


def stage_validate():
    paired(SPECS / "final.json", EVID / "validation.json", "validation", N_VALID, h2h=True)
    paired(SPECS / f"{PPO}.json", EVID / "validation-ppo.json", "validation", N_VALID, h2h=True)


def stage_final():
    paired(SPECS / "final.json", EVID / "final.json", "final", N_FINAL, h2h=True)


def stage_waits():
    out = ART / "oracle/final-waits.jsonl"
    oracle("--mode", "policy", "--policy", SPECS / "final.json", "--no-branch", "--split", "final", "--count", N_FINAL, "--out", out)
    games = lines(out)
    n = defer = 0
    by, pressed, free, waits = {}, [0, 0], [0, 0], []
    for g in games:
        per = {}
        for r in g["rows"]:
            n += 1
            d = r["chosen"] != "go"
            defer += d
            key = f'{r["action"]}:{r["chosen"]}'
            by[key] = by.get(key, 0) + 1
            box = pressed if r["obs"][13] > 0 else free
            box[0] += 1
            box[1] += d
            if d:
                per.setdefault(r["player"], []).append(r["tick"])
        for ticks in per.values():
            start = prev = ticks[0]
            looks = 1
            for t in ticks[1:]:
                if t - prev <= 10:
                    looks += 1
                else:
                    waits.append((looks, (prev - start + 1) / 20))
                    start, looks = t, 1
                prev = t
            waits.append((looks, (prev - start + 1) / 20))
    rate = lambda box: {"decisions": box[0], "deferred": box[1], "rate": round(box[1] / max(1, box[0]), 4)}  # noqa: E731
    write(EVID / "waits.json", {
        "note": "The frozen policy against the baseline on the final openings, both sides. Free decisions only.",
        "teamMinutes": len(games), "decisions": n, "decisionsPerTeamMinute": round(n / len(games), 2), "deferred": defer,
        "deferRate": round(defer / max(1, n), 4), "byKickAndChoice": dict(sorted(by.items())),
        "underPressure": rate(pressed), "noPressure": rate(free), "waits": len(waits),
        "waitsPerTeamMinute": round(len(waits) / len(games), 2),
        "meanLooks": round(float(np.mean([w[0] for w in waits])), 2) if waits else 0,
        "meanSeconds": round(float(np.mean([w[1] for w in waits])), 3) if waits else 0,
        "longestLooks": max([w[0] for w in waits], default=0), "longestSeconds": max([w[1] for w in waits], default=0)})


def describe(c):
    parts = []
    if c["goals"]:
        parts.append(f'{c["goals"]} goal' + ("s" if c["goals"] > 1 else ""))
    if c["conceded"]:
        parts.append(f'{c["conceded"]} conceded')
    parts.append(f'{c["direct"]} direct reception' + ("" if c["direct"] == 1 else "s"))
    parts.append(f'{c["turnovers"]} turnover' + ("" if c["turnovers"] == 1 else "s"))
    return ", ".join(parts)


def stage_clips():
    # Scoreboard names come from the spec labels, so the clips use two presentable copies.
    # A label only names a team: the matches are the same as with baseline.json and final.json.
    final = read(SPECS / "final.json")
    write(SPECS / "media-handwritten.json", {"label": "Hand-written"})
    write(SPECS / "media-learned.json", {**final, "label": "Learned release"})
    out = ART / "clips-v3.jsonl"
    if not out.exists():
        # 800 demo openings: the frozen policy's first wait comes in the first nine seconds in about one opening in twenty.
        # An earlier run of this stage already scanned the first 160 of them. The scan is deterministic, so keep those rows.
        earlier = ART / "clips-v2.jsonl"
        done = len(lines(earlier)) if earlier.exists() else 0
        result = run("node", "--no-warnings", f"{REL}/clips.ts", SPECS / "final.json", CLIP_OPENINGS - done, done, capture=True)
        out.write_text((earlier.read_text() if done else "") + result.stdout)
    value = lambda c: sum(W[k] * c[k] for k in W)  # noqa: E731
    scanned = lines(out)
    for r in scanned:
        if r.get("waits"):
            r["gain"] = value(r["right"]) - value(r["left"])
    rows = [r for r in scanned if r.get("waits") and 1.5 <= r["time"] <= 47]
    level = lambda r: r["right"]["goals"] == r["left"]["goals"] and r["right"]["conceded"] == r["left"]["conceded"]  # noqa: E731
    # The brief's picture: a held pass, then a completed one, where the other arm lost the ball. `a` is the arm that keeps it.
    picture = lambda r, a, b: (r["kick"] == "pass" and level(r) and r[a]["direct"] >= 1 and r[a]["turnovers"] == 0  # noqa: E731
                               and r[b]["direct"] == 0 and r[b]["turnovers"] >= 1)
    # The clips are picked, so say what they are picked from. A match without a wait is the hand-written match.
    waited = [r for r in scanned if r.get("waits")]
    net = lambda sc: sc[0] - sc[1]  # noqa: E731
    score = np.array([net(r["score"]["right"]) - net(r["score"]["left"]) if r.get("waits") else 0 for r in scanned], dtype=float)
    mean, se = float(score.mean()), float(score.std(ddof=1) / np.sqrt(len(score)))
    tally = lambda xs: {"better": sum(x > 1e-9 for x in xs), "same": sum(abs(x) <= 1e-9 for x in xs), "worse": sum(x < -1e-9 for x in xs)}  # noqa: E731
    write(EVID / "demo-scan.json", {
        "note": "Not a registered comparison. Demo openings scanned for clips: the learned team at home against the hand-written "
                "team, beside the hand-written team's own match on the same opening. One side only.",
        "openings": len(scanned), "seeds": [scanned[0]["seed"], scanned[-1]["seed"]], "openingsWithAWait": len(waited),
        "firstWaitInFirstNineSeconds": sum(r["time"] <= 9 for r in waited),
        "tenSecondsAfterFirstWait": {**tally([r["gain"] for r in waited]),
                                     "meanValue": round(float(np.mean([r["gain"] for r in waited])), 4),
                                     "se": round(float(np.std([r["gain"] for r in waited], ddof=1) / np.sqrt(len(waited))), 4),
                                     "directAfterWait": round(float(np.mean([r["right"]["direct"] for r in waited])), 3),
                                     "directAfterGoing": round(float(np.mean([r["left"]["direct"] for r in waited])), 3),
                                     "turnoversAfterWait": round(float(np.mean([r["right"]["turnovers"] for r in waited])), 3),
                                     "turnoversAfterGoing": round(float(np.mean([r["left"]["turnovers"] for r in waited])), 3)},
        "heldPassCompletedWhereGoingLostIt": sum(picture(r, "right", "left") for r in waited),
        "heldPassLostWhereGoingCompletedIt": sum(picture(r, "left", "right") for r in waited),
        "wholeMatchGoalDifference": {"delta": round(mean, 4), "se": round(se, 4), "ci95": [round(mean - 1.96 * se, 4), round(mean + 1.96 * se, 4)],
                                     "gained": int((score > 0).sum()), "equal": int((score == 0).sum()), "lost": int((score < 0).sum())}})
    left = {"label": "Hand-written: swings at once", "role": "reference", "home": "specs/media-handwritten.json",
            "away": "specs/media-handwritten.json"}
    right = {"label": "Learned release: holds the swing", "role": "learned", "home": "specs/media-learned.json",
             "away": "specs/media-handwritten.json"}
    clips, used = [], set()

    def add(clip_id, r, opening):
        if r is None or r["seed"] in used:
            return False
        used.add(r["seed"])
        t, number = r["time"], r["agent"].split("-")[1]
        # Until the first wait both sides are one match. A clip from kickoff shows the moment they split,
        # so prefer it when the wait comes early enough to keep the clip under twenty seconds.
        start = 0 if t <= 9 else int(t) - 3
        stop = min(60, start + 20, int(t) + 11)
        how = "chooses again at the next look" if r["choice"] == "reconsider" else "keeps the same plan"
        clips.append({"id": clip_id, "kind": "compare", "env": "3v3", "seed": r["seed"], "from": start, "to": stop,
                      "left": left, "right": right, "focus": [r["agent"]],
                      "caption": f"{opening} Both sides are the same match until {t:.1f} s, when the learned #{number} holds the "
                                 f"{r['kick']} for a look and {how}. Next ten seconds: {describe(r['right'])} after the wait, "
                                 f"{describe(r['left'])} after going at once.",
                      "evidence": {"waitAt": t, "sameMatchUntil": t, "afterWait": r["right"], "afterGoing": r["left"]}})
        return True

    def pick(pool, best, early_only=False):
        early = [r for r in pool if r["time"] <= 9 and r["seed"] not in used]
        late = [] if early_only else [r for r in pool if r["seed"] not in used]
        ranked = sorted(early or late, key=lambda r: (r["gain"], r["right"]["direct"] - r["right"]["turnovers"]))
        return (ranked[-1] if best else ranked[0]) if ranked else None

    if rows:
        opens = [r for r in rows if picture(r, "right", "left")]
        if not add("wait-then-pass", pick(opens, True), "Same opening, same moment."):
            add("wait-keeps-the-ball", pick([r for r in rows if r["gain"] > 0 and level(r)] or rows, True), "Same opening, same moment.")
        costs = [r for r in rows if level(r) and r["right"]["turnovers"] >= 1 and r["left"]["turnovers"] == 0]
        add("wait-costs-the-ball", pick(costs or [r for r in rows if r["gain"] < 0] or rows, False), "Waiting is not free.")
        add("wait-then-goal", pick([r for r in rows if r["right"]["goals"] > r["left"]["goals"]], True), "Same opening, same moment.")
        if all(c["from"] > 0 for c in clips[:1]):
            # The main clip starts late. Add one that shows the split from kickoff.
            add("wait-from-kickoff", pick([r for r in rows if r["gain"] > 0 and level(r)], True, early_only=True), "Same opening, same moment.")
    else:
        clips.append({"id": "same-opening", "kind": "compare", "env": "3v3", "seed": 380_000_000, "from": 0, "to": 20, "left": left,
                      "right": right, "caption": "The frozen policy never waited on the demo openings: both sides are the same match."})
    write(HERE / "media.json", {"experiment": EXP, "ladder": "ladder.json", "clips": clips})
    # Recordings from an earlier manifest would be stale. This folder holds only this experiment's own recordings.
    if SHOWCASE.exists():
        for old in SHOWCASE.glob("*.json.gz"):
            old.unlink()
    cli("record", "--media", HERE / "media.json", "--out", SHOWCASE)


def stage_ladder():
    entries = [{"id": "baseline", "label": "Hand-written: always go", "kind": "baseline", "step": 0, "spec": "specs/baseline.json"},
               {"id": "tight", "label": "Tight opponent", "kind": "opponent", "step": 0, "spec": "specs/tight.json"},
               {"id": "wide", "label": "Wide opponent", "kind": "opponent", "step": 0, "spec": "specs/wide.json"}]
    for it in PPO_LADDER:
        entries.append({"id": f"ppo-{it:03d}", "label": f"PPO iteration {it}", "kind": "checkpoint", "step": it,
                        "spec": f"specs/ppo-iter-{it:03d}.json"})
    for step, (name, label) in enumerate((("fitted-m02", "Round 2 fit, margin 0.02"), ("fitted-m05", "Round 2 fit, margin 0.05"),
                                          ("rule-fit", "Threshold rule from branch outcomes"), ("rule-es", "Threshold rule from evolution"))):
        entries.append({"id": name, "label": label, "kind": "checkpoint", "step": PPO_ITERS + 4 * (step + 1), "spec": f"specs/{name}.json"})
    entries.append({"id": "final", "label": "Frozen final", "kind": "final", "step": PPO_ITERS + 20, "spec": "specs/final.json"})
    write(HERE / "ladder.config.json", {
        "experiment": EXP, "title": "Release timing: policy updates against always going", "env": "3v3",
        "xLabel": "Policy update (PPO iterations, then round-2 fits)", "mode": "anchored", "entries": entries,
        "seeds": {"experiment": EXP, "split": "selection", "count": N_SELECT}})
    if not (HERE / "ladder.json").exists():
        cli("ladder", "--config", HERE / "ladder.config.json", "--out", HERE / "ladder.json")
    # The foresight oracle is not a player, so it cannot be a ladder entry. Keep it beside the ladder as a reference line.
    ladder = read(HERE / "ladder.json")
    games = lines(ART / "oracle/ceiling-all.jsonl")
    by_seed = {}
    for g in games:
        d = g["score"][g["team"]] - g["score"][1 - g["team"]]
        by_seed.setdefault(g["seed"], []).append(1. if d > 0 else .5 if d == 0 else 0.)
    seeds = sorted(by_seed)

    def elo(picks):
        scores = [s for k in picks for s in by_seed[k]]
        e = (sum(scores) + .5) / (len(scores) + 1)
        return 1000 + 400 * float(np.log10(e / (1 - e)))

    rng = np.random.default_rng(0)
    boots = sorted(elo([seeds[i] for i in rng.integers(0, len(seeds), len(seeds))]) for _ in range(300))
    flat = [s for k in seeds for s in by_seed[k]]
    ladder["reference"] = [{
        "id": "foresight-oracle", "label": "Foresight oracle: branches every release and keeps the better next ten seconds",
        "note": "Not a player. It reads the future. Measured against always going on development openings 340,000,000 to 340,000,063.",
        "elo": round(elo(seeds), 1), "lo": round(boots[7], 1), "hi": round(boots[292], 1), "games": len(flat),
        "wins": flat.count(1.), "draws": flat.count(.5), "losses": flat.count(0.)}]
    write(HERE / "ladder.json", ladder)


def stage_transfer():
    final = read(SPECS / "final.json")
    write(SPECS / "final-11v11.json", {"label": "learned release", "plan": "possession", "modules": final["modules"]})
    write(SPECS / "possession.json", {"label": "possession", "plan": "possession"})
    out = EVID / "transfer-11v11.json"
    if not out.exists():
        cli("paired", "--env", "11v11", "--candidate", SPECS / "final-11v11.json", "--baseline", SPECS / "possession.json",
            "--opponents", "heldout", "--experiment", EXP, "--split", "validation", "--offset", 5000, "--count", 6,
            "--seconds", 300, "--head-to-head", "--out", out)


STAGES = [stage_ppo, stage_rule_es, stage_explore, stage_fit, stage_select, stage_validate, stage_final, stage_waits,
          stage_clips, stage_ladder, stage_transfer]

if __name__ == "__main__":
    for d in (SPECS, EVID, LOGS, ART / "selection"):
        d.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:]
    for stage in STAGES:
        if wanted and stage.__name__.removeprefix("stage_") not in wanted:
            continue
        print(f"== {stage.__name__}", flush=True)
        stage()
    print("== pipeline complete", flush=True)
