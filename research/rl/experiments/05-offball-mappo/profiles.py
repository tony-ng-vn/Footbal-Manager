"""Control: search the two numbers of the hand-written support profile.

Stage 1 plays a grid of (range, depth) against the baseline on training
openings from both sides. Stage 2 replays the best few on selection openings
with more games. `--refine` then searches a finer grid around the stage 2
winner and replays its best few, with the stage 2 winner, on fresh selection
openings, so the named best profile carries an estimate that did not choose
it. The learned policy has to beat that profile, not only the default.

Run from the repository root:
  research/intelligence/.venv/bin/python research/rl/experiments/05-offball-mappo/profiles.py
  research/intelligence/.venv/bin/python research/rl/experiments/05-offball-mappo/profiles.py --refine
"""

import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import Bridge, paired_jobs, seeds  # noqa: E402

EXPERIMENT = "05-offball-mappo"
BASELINE = {"label": "baseline"}
RANGES = [5., 6., 7., 8., 9., 10.5]
DEPTHS = [.25, .42, .55, .65, .75, .85]
GRID_SEEDS = seeds(EXPERIMENT, "train", 32, 40_000_000)
PICK_SEEDS = seeds(EXPERIMENT, "selection", 160, 0)
FINE_RANGES = [6.5, 7., 7.5, 8.5]
FINE_DEPTHS = [.05, .12, .18, .25, .32]
FINE_SEEDS = seeds(EXPERIMENT, "train", 64, 41_000_000)
FINE_PICK_SEEDS = seeds(EXPERIMENT, "selection", 160, 160)
KEYS = ("goals", "shots", "passes", "direct", "turnovers")


def profile(r, d):
    return {"label": f"profile-{r:g}-{d:g}", "profile": {"range": r, "depth": d}}


def score(bridge, specs, seed_list):
    jobs, index = paired_jobs("3v3", specs, [BASELINE], seed_list, seconds=60)
    # Reuse built-in profiles only. A module on either team keeps the batch fresh.
    results = bridge.run(jobs, cache_module=lambda _: False)
    per = [dict(gd=[], bursts=0, **{k: 0 for k in KEYS}, conceded=0) for _ in specs]
    by_seed = [dict() for _ in specs]
    for (c, side), job, r in zip(index, jobs, results):
        gd = r["score"][side] - r["score"][1 - side]
        by_seed[c][job["seed"]] = by_seed[c].get(job["seed"], 0) + gd / 2
        m = r["metrics"][side]
        for k in KEYS:
            per[c][k] += m[k]
        per[c]["conceded"] += r["metrics"][1 - side]["goals"]
        per[c]["bursts"] += r["flags"][side]["contactBursts"]
    rows = []
    for c, spec in enumerate(specs):
        x = np.array(list(by_seed[c].values()))
        games = 2 * len(x)
        rows.append({"label": spec["label"], "profile": spec.get("profile", {"range": 7, "depth": .42}), "openings": len(x), "games": games,
                     "gd": round(float(x.mean()), 4), "se": round(float(x.std(ddof=1) / np.sqrt(len(x))), 4),
                     **{k: round(per[c][k] / games, 3) for k in (*KEYS, "conceded", "bursts")}})
    return rows


def refine():
    started = time.monotonic()
    out = json.loads((HERE / "profiles.json").read_text())
    first = out["best"]["profile"]
    with Bridge() as bridge:
        grid = score(bridge, [profile(r, d) for r in FINE_RANGES for d in FINE_DEPTHS], FINE_SEEDS)
        for row in grid:
            print("fine", row["label"], row["gd"], "+-", row["se"], flush=True)
        best = [r["profile"] for r in sorted(grid, key=lambda r: -r["gd"]) if r["profile"] != first][:4]
        pick = score(bridge, [profile(q["range"], q["depth"]) for q in [first] + best], FINE_PICK_SEEDS)
        for row in pick:
            print("fine pick", row["label"], row["gd"], "+-", row["se"], flush=True)
        games, cpu = bridge.games, bridge.cpu_seconds
    chosen = max(pick, key=lambda r: r["gd"])
    out["refine"] = {"grid": {"seeds": [FINE_SEEDS[0], FINE_SEEDS[-1]], "ranges": FINE_RANGES, "depths": FINE_DEPTHS, "rows": grid},
                     "pick": {"seeds": [FINE_PICK_SEEDS[0], FINE_PICK_SEEDS[-1]], "rows": pick},
                     "games": games, "cpuSeconds": round(cpu, 1), "wallSeconds": round(time.monotonic() - started, 1)}
    out["firstBest"] = out.get("firstBest", out["best"])
    out["best"] = chosen
    (HERE / "profiles.json").write_text(json.dumps(out, indent=1) + "\n")
    (HERE / "specs" / "best-profile.json").write_text(json.dumps(
        {"label": "best-profile", "profile": chosen["profile"]}, indent=1) + "\n")
    print("best", chosen, flush=True)


def main():
    if "--refine" in sys.argv:
        return refine()
    started = time.monotonic()
    with Bridge() as bridge:
        grid = score(bridge, [profile(r, d) for r in RANGES for d in DEPTHS], GRID_SEEDS)
        for row in grid:
            print("grid", row["label"], row["gd"], "+-", row["se"], flush=True)
        best = sorted(grid, key=lambda r: -r["gd"])[:6]
        specs = [BASELINE] + [profile(r["profile"]["range"], r["profile"]["depth"]) for r in best]
        pick = score(bridge, specs, PICK_SEEDS)
        for row in pick:
            print("pick", row["label"], row["gd"], "+-", row["se"], flush=True)
        games, cpu = bridge.games, bridge.cpu_seconds
    chosen = max(pick[1:], key=lambda r: r["gd"])
    out = {"experiment": EXPERIMENT, "opponent": "baseline", "seconds": 60,
           "grid": {"seeds": [GRID_SEEDS[0], GRID_SEEDS[-1]], "ranges": RANGES, "depths": DEPTHS, "rows": grid},
           "pick": {"seeds": [PICK_SEEDS[0], PICK_SEEDS[-1]], "rows": pick},
           "best": chosen, "games": games, "cpuSeconds": round(cpu, 1), "wallSeconds": round(time.monotonic() - started, 1)}
    (HERE / "profiles.json").write_text(json.dumps(out, indent=1) + "\n")
    (HERE / "specs").mkdir(exist_ok=True)
    (HERE / "specs" / "baseline.json").write_text(json.dumps(BASELINE, indent=1) + "\n")
    (HERE / "specs" / "best-profile.json").write_text(json.dumps(
        {"label": "best-profile", "profile": chosen["profile"]}, indent=1) + "\n")
    print("best", chosen, flush=True)


if __name__ == "__main__":
    main()
