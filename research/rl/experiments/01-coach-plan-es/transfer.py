"""Transfer check: full ninety-minute matches with the frozen plan.

The search only ever saw fifteen-minute openings. Here the frozen plan and
the reference plan each play whole matches (two halves, ends changed, the
coach adjusting throughout) against the frozen pressing side on the same
openings, once at home and once away. Seeds come from the final split, past
the 24 scored openings, and are played once.

  python transfer.py specs/final.json [count] [offset]
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE, INTENSITY, POSSESSION, Lab, job, row, seeds

tuned = json.loads(open(sys.argv[1]).read())
count = int(sys.argv[2]) if len(sys.argv) > 2 else 2
offset = int(sys.argv[3]) if len(sys.argv) > 3 else 1000
openings = seeds(EXPERIMENT, "final", count, offset)
arms = [("reference", POSSESSION), ("tuned", tuned)]
jobs, index = [], []
for seed in openings:
    for name, spec in arms:
        for side in (0, 1):
            jobs.append(job("11v11", INTENSITY if side else spec, spec if side else INTENSITY, seed))  # whole match: 2 x 45 minutes
            index.append((seed, name, side))
with Lab("transfer") as lab:
    results = lab.run(jobs)
games, totals = [], {name: {"games": 0, "goals": 0, "conceded": 0, "shots": 0, "shotsAgainst": 0, "passes": 0, "possession": 0.,
                            "territory": 0., "coach": 0, "points": 0, "bursts": 0, "repeat": 0, "outside": 0.} for name, _ in arms}
for (seed, name, side), r in zip(index, results):
    m = row(r, side)
    t = totals[name]
    t["games"] += 1
    for k in ("goals", "conceded", "shots", "shotsAgainst", "passes", "possession", "territory", "coach", "bursts", "repeat"):
        t[k] += m[k]
    t["outside"] = max(t["outside"], m["outside"])
    t["points"] += 3 if m["gd"] > 0 else 1 if m["gd"] == 0 else 0
    games.append({"seed": seed, "arm": name, "home": side == 0, "score": [m["goals"], m["conceded"]], "shots": [m["shots"], m["shotsAgainst"]],
                  "possession": round(m["possession"], 3), "territory": round(m["territory"], 3), "coach": m["coach"]})
    print(seed, f"{name:9s}", "home" if side == 0 else "away", "score", m["goals"], "-", m["conceded"], "shots", m["shots"], "-", m["shotsAgainst"],
          "possession", round(m["possession"], 3), "coach changes", m["coach"], flush=True)
for t in totals.values():
    t["possession"] = round(t["possession"] / t["games"], 4)
    t["territory"] = round(t["territory"] / t["games"], 4)
(HERE / "results").mkdir(exist_ok=True)
(HERE / "results/transfer.json").write_text(json.dumps({"seeds": [openings[0], openings[-1]], "seconds": 5400, "opponent": "intensity",
                                                         "tuned": tuned["label"], "totals": totals, "games": games}, indent=1) + "\n")
print(json.dumps(totals, indent=1))
