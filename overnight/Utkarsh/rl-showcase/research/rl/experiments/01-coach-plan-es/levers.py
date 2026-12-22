"""Which of the five numbers moves territory and shots? Set one number of the possession plan to the
pressing side's value at a time (and the reverse: the pressing numbers with one possession value restored).

  python levers.py [count]
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE, INTENSITY, NUMBERS, POSSESSION, Lab, mean_of, numbers, seeds, spec, table, versus

count = int(sys.argv[1]) if len(sys.argv) > 1 else 6
reverse = "--reverse" in sys.argv  # also restore one possession value inside the pressing numbers
dev = seeds(EXPERIMENT, "train", count, 0)
own, theirs = numbers("possession"), numbers("intensity")
variants = [POSSESSION, spec("numbers", values=theirs)]
variants += [spec(f"only {k}={theirs[k]:g}", values={k: theirs[k]}) for k in NUMBERS]
if reverse:
    variants += [spec(f"all but {k}", values={**theirs, k: own[k]}) for k in NUMBERS]
measures = ["shots", "shotsAgainst", "goals", "conceded", "fitness", "possession", "territory", "finalThird", "passes", "turnovers", "coach"]
with Lab("trace") as lab:
    rows = versus(lab, variants, [INTENSITY], dev)
    print(f"seeds {dev[0]}..{dev[-1]} ({count} openings, both ends, 900 s) fresh {lab.fresh} cached {lab.cached}")
    print(table([v["label"] for v in variants], [r[0] for r in rows], measures))
    (HERE / "logs").mkdir(exist_ok=True)
    (HERE / "logs/levers.json").write_text(json.dumps({"seeds": [dev[0], dev[-1]], "seconds": 900, "opponent": "intensity",
        "variants": [{"spec": v, **{m: round(mean_of(r[0], m), 4) for m in measures}} for v, r in zip(variants, rows)]}, indent=1) + "\n")
