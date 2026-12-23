"""Choose a checkpoint on selection seeds.

Reads the saved centres of one or more training runs, writes a TeamSpec for
each requested step and plays every one against the baseline on the same
selection openings from both sides. The held-out panel is not used here.

  python choose.py --tag round1 --runs es1 --steps 5,10,15,20,25,30 --count 48
"""
from __future__ import annotations

import argparse
import json

import numpy as np

from common import BASELINE, EXPERIMENT, HERE, NAMES, OUT, Bridge, linear, paired_table, seeds

parser = argparse.ArgumentParser()
parser.add_argument("--tag", required=True)
parser.add_argument("--runs", default="", help="comma-separated run names with logs/<run>.training.jsonl")
parser.add_argument("--steps", default="", help="comma-separated training steps, or `all:<stride>`")
parser.add_argument("--average", type=int, default=0, help="also score the mean of the last N centres of each run")
parser.add_argument("--extra", default="", help="comma-separated spec files to score as well")
parser.add_argument("--count", type=int, default=48)
parser.add_argument("--offset", type=int, default=0)
parser.add_argument("--flags", action="store_true", help="also play the baseline against itself and compare contact flags on the same games")
args = parser.parse_args()


def centres(run: str) -> list[list[float]]:
    """Centre after each step. Index 0 is the start, index k the weights after k updates."""
    rows = [json.loads(line) for line in (HERE / "logs" / f"{run}.training.jsonl").read_text().splitlines()]
    out = [row["x"] for row in rows]
    if "after" in rows[-1]:
        out.append(rows[-1]["after"])
    else:
        state = OUT / run / "state.json"
        final = HERE / "logs" / f"{run}.final.json"
        out.append(json.loads(final.read_text())["w"] if final.exists() else json.loads(state.read_text())["x"])
    return out


specs, meta = [], []
for run in [r for r in args.runs.split(",") if r]:
    xs = centres(run)
    last = len(xs) - 1
    if args.steps.startswith("all:"):
        stride = int(args.steps[4:])
        steps = sorted(set(list(range(stride, last + 1, stride)) + [last]))
    else:
        steps = [int(s) for s in args.steps.split(",") if int(s) <= last]
    for step in steps:
        name = f"{run}-{step:03d}"
        spec = linear(xs[step], f"{run} step {step}")
        (HERE / "specs" / f"{name}.json").write_text(json.dumps(spec, indent=1) + "\n")
        specs.append(spec)
        meta.append({"id": name, "run": run, "step": step, "w": xs[step]})
    if args.average:
        mean = np.mean(xs[-args.average:], axis=0).tolist()
        name = f"{run}-avg{args.average}"
        spec = linear(mean, f"{run} mean of last {args.average}")
        (HERE / "specs" / f"{name}.json").write_text(json.dumps(spec, indent=1) + "\n")
        specs.append(spec)
        meta.append({"id": name, "run": run, "step": last, "w": mean})
for path in [p for p in args.extra.split(",") if p]:
    spec = json.loads(open(path).read())
    specs.append(spec)
    meta.append({"id": path.split("/")[-1].removesuffix(".json"), "run": "extra", "step": -1,
                 "w": spec["modules"][0]["params"]["net"]["layers"][0]["w"][0]})
if args.flags:
    specs.append(BASELINE)
    meta.append({"id": "baseline", "run": "reference", "step": -1, "w": []})

seed_list = seeds(EXPERIMENT, "selection", args.count, args.offset)
with Bridge() as bridge:
    gd, metrics = paired_table(bridge, specs, [BASELINE], seed_list)
    games, cpu = bridge.games, bridge.cpu_seconds
rows = []
for m, d, team in zip(meta, gd, metrics):
    se = float(d.std(ddof=1) / np.sqrt(len(d)))
    per_seed_bursts = team.pop("burstsPerSeed")
    row = {**m, "gd": round(float(d.mean()), 4), "se": round(se, 4), "gained": int((d > 0).sum()), "lost": int((d < 0).sum()),
           **{k: round(v, 3) for k, v in team.items()},
           "perSeed": [round(float(v), 3) for v in d]}  # goal difference per opening, sides averaged, in seed order
    if args.flags:
        # Contact flags against the baseline's own on the same openings. `burstsUpper` is the mean difference plus one
        # standard error: the freeze rule for round 4 needs it at or below zero.
        extra = per_seed_bursts - metrics[-1]["burstsPerSeed"] if m["id"] != "baseline" else np.zeros(len(d))
        row["burstsDiff"] = round(float(extra.mean()), 4)
        row["burstsDiffSe"] = round(float(extra.std(ddof=1) / np.sqrt(len(extra))), 4)
        row["burstsUpper"] = round(row["burstsDiff"] + row["burstsDiffSe"], 4)
        row["concentratedGames"] = int(round(team["concentrated"] * 2 * len(d)))
        row["burstsPerSeed"] = [round(float(v), 3) for v in per_seed_bursts]
    rows.append(row)
    print(f"{m['id']:16s} gd {d.mean():+.3f} ± {se:.3f}  gained {rows[-1]['gained']} lost {rows[-1]['lost']}  goals {team['goals']:.2f} "
          f"conceded {team['conceded']:.2f} shots {team['shots']:.2f} passes {team['passes']:.2f} direct {team['direct']:.2f} "
          f"turnovers {team['turnovers']:.2f} carries {team['carries']:.2f}"
          + (f"  bursts {team['bursts']:.2f} ({row['burstsDiff']:+.2f} ± {row['burstsDiffSe']:.2f}) concentrated {row['concentratedGames']}"
             if args.flags else ""), flush=True)
pool = rows
if args.flags:
    # Eligible: bursts below the baseline's by at least one standard error, and no more concentrated games than the baseline.
    reference = rows[-1]["concentratedGames"]
    for r in rows:
        r["eligible"] = r["id"] != "baseline" and r["burstsUpper"] <= 0 and r["concentratedGames"] <= reference
    pool = [r for r in rows if r["eligible"]]
    print("eligible on flags:", ", ".join(r["id"] for r in pool) or "none")
best = max(pool or rows, key=lambda r: r["gd"])
print(f"best on selection seeds: {best['id']} ({best['gd']:+.3f} ± {best['se']:.3f})" + ("" if pool else "  (no entry is eligible on flags)"))
for name, w in zip(NAMES, best["w"]):
    print(f"  {name:20s} {w:+.3f}")
(HERE / "logs" / f"selection-{args.tag}.json").write_text(json.dumps(
    {"seeds": [seed_list[0], seed_list[-1]], "games": games, "cpuSeconds": round(cpu, 1), "opponent": "baseline",
     "best": best["id"], "rows": rows}, indent=1) + "\n")
