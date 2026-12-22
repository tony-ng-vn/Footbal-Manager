"""The held-out low block has only had short runs. Play it over a full half before relying on it.

Reference possession side against the low block, both ends, 45 minutes, on
development openings. Prints the two teams' numbers and exploit flags and
writes logs/lowblock-half.json. No tuned plan is involved.

  python lowblock_check.py [count]
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE, LOW_BLOCK, POSSESSION, Lab, job, row, seeds

count = int(sys.argv[1]) if len(sys.argv) > 1 else 2
dev = seeds(EXPERIMENT, "train", count, 0)
jobs = [job("11v11", LOW_BLOCK if side else POSSESSION, POSSESSION if side else LOW_BLOCK, seed, seconds=2700)
        for seed in dev for side in (0, 1)]
with Lab("trace") as lab:
    results = lab.run(jobs)
out = []
for j, r in zip(jobs, results):
    side = 0 if j["home"]["label"] == "possession" else 1
    mine, theirs = row(r, side), row(r, 1 - side)
    out.append({"seed": j["seed"], "possessionHome": side == 0, "score": r["score"], "possession": mine, "lowBlock": theirs})
    print(j["seed"], "home" if side == 0 else "away", "score", r["score"], "possession side shots", mine["shots"], "passes", mine["passes"],
          "poss", round(mine["possession"], 3), "territory", round(mine["territory"], 3), "| low block shots", theirs["shots"], "passes",
          theirs["passes"], "flags", {k: theirs[k] for k in ("bursts", "repeat", "concentrated", "outside")},
          "| possession flags", {k: mine[k] for k in ("bursts", "repeat", "concentrated", "outside")}, flush=True)
(HERE / "logs").mkdir(exist_ok=True)
(HERE / "logs/lowblock-half.json").write_text(json.dumps({"seeds": [dev[0], dev[-1]], "seconds": 2700, "games": out}, indent=1) + "\n")
