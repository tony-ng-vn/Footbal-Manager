"""Probe of the separate candidate: does a plan-level shooting preference turn territory into chances?

Development openings from the train split only. The tuned plan with a bonus
of 0, 2 and 4 added to the value of a shot (shoot.ts), against the frozen
pressing side from both ends. Reports shots, where they were taken from and
what came of them. This is not part of the registered result.

  python probe_shoot.py specs/final.json [count] [offset] [bonuses]
"""
from __future__ import annotations

import json
import math
import sys

from lab import EXPERIMENT, HERE, INTENSITY, Lab, job, seeds

tuned = json.loads(open(sys.argv[1]).read())
count = int(sys.argv[2]) if len(sys.argv) > 2 else 6
offset = int(sys.argv[3]) if len(sys.argv) > 3 else 6000
bonuses = [float(t) for t in sys.argv[4].split(",")] if len(sys.argv) > 4 else [0., 2., 4.]
openings = seeds(EXPERIMENT, "train", count, offset)
module = "research/rl/experiments/01-coach-plan-es/shoot.ts"
variants = [{**tuned, "label": f"bonus {b:g}", "modules": [{"hook": "value", "module": module, "params": {"bonus": b}}]} for b in bonuses]
jobs, index = [], []
for v, spec in enumerate(variants):
    for seed in openings:
        for side in (0, 1):
            jobs.append(job("11v11", INTENSITY if side else spec, spec if side else INTENSITY, seed, seconds=900, events=True))
            index.append((v, side))
with Lab("probe-shoot") as lab:
    results = lab.run(jobs)
rows = [{"bonus": b, "games": 0, "shots": 0, "shotsAgainst": 0, "goals": 0, "conceded": 0, "ranges": [], "territory": 0., "possession": 0.,
         "bursts": 0, "repeat": 0} for b in bonuses]
for (v, side), r in zip(index, results):
    row = rows[v]
    row["games"] += 1
    row["shots"] += r["metrics"][side]["shots"]
    row["shotsAgainst"] += r["metrics"][1 - side]["shots"]
    row["goals"] += r["score"][side]
    row["conceded"] += r["score"][1 - side]
    row["territory"] += r["metrics"][side]["territory"]
    row["possession"] += r["metrics"][side]["possession"]
    row["bursts"] += r["flags"][side]["contactBursts"]
    row["repeat"] += r["flags"][side]["repeatStrikes"]
    # 900 s stays in the first half: home attacks +x, away attacks -x.
    goal_x = 52.5 if side == 0 else -52.5
    for e in r["events"]:
        if e["kind"] == "strike" and e.get("action") == "shoot" and e["team"] == side:
            row["ranges"].append(math.hypot(goal_x - e["position"]["x"], e["position"]["y"]))
out = []
for row in rows:
    g = row["games"]
    ranges = sorted(row.pop("ranges"))
    summary = {"bonus": row["bonus"], "games": g, "shotsPerGame": round(row["shots"] / g, 3), "shotsAgainstPerGame": round(row["shotsAgainst"] / g, 3),
               "goals": row["goals"], "conceded": row["conceded"], "goalsPerShot": round(row["goals"] / row["shots"], 3) if row["shots"] else None,
               "medianShotRange": round(ranges[len(ranges) // 2], 1) if ranges else None, "longestShot": round(ranges[-1], 1) if ranges else None,
               "territory": round(row["territory"] / g, 3), "possession": round(row["possession"] / g, 3),
               "contactBursts": row["bursts"], "repeatStrikes": row["repeat"]}
    out.append(summary)
    print(summary, flush=True)
(HERE / "logs").mkdir(exist_ok=True)
(HERE / "logs/probe-shoot.json").write_text(json.dumps({"seeds": [openings[0], openings[-1]], "seconds": 900, "opponent": "intensity",
                                                        "tuned": tuned["label"], "variants": out}, indent=1) + "\n")
