"""Compare a few plans on the same training openings against the frozen pressing side, both ends.

Used between rounds to choose where the next search starts. Train split only.

  python compare.py <name> <offset> <count> spec.json [spec.json ...]

A spec argument may also be `pressing-numbers` (the reference possession side with the pressing side's five numbers).
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE, INTENSITY, POSSESSION, Lab, mean_of, numbers, seeds, spec, table, versus

name, offset, count = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
variants = []
for arg in sys.argv[4:]:
    if arg == "pressing-numbers":
        variants.append(spec("pressing-numbers", values=numbers("intensity")))
    elif arg == "reference":
        variants.append(POSSESSION)
    else:
        variants.append(json.loads(open(arg).read()))
openings = seeds(EXPERIMENT, "train", count, offset)
measures = ["shots", "shotsAgainst", "goals", "conceded", "fitness", "possession", "territory", "finalThird", "passes", "turnovers", "coach"]
with Lab(f"compare-{name}") as lab:
    rows = versus(lab, variants, [INTENSITY], openings)
    print(f"seeds {openings[0]}..{openings[-1]} ({count} openings, both ends, 900 s) fresh {lab.fresh} cached {lab.cached}")
    print(table([v["label"] for v in variants], [r[0] for r in rows], measures))
    (HERE / "logs").mkdir(exist_ok=True)
    (HERE / f"logs/compare-{name}.json").write_text(json.dumps({"seeds": [openings[0], openings[-1]], "seconds": 900, "opponent": "intensity",
        "variants": [{"spec": v, **{m: round(mean_of(r[0], m), 4) for m in measures}} for v, r in zip(variants, rows)]}, indent=1) + "\n")
