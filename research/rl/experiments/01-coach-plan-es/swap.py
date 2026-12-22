"""Trace the cause before any search: swap one ingredient at a time between the two reference plans.

Each variant is the possession side with one ingredient taken from the
pressing side, playing the frozen pressing side from both ends on the same
development openings (train split, offsets 0..). Prints a table and writes
logs/swap.json.

  python research/rl/experiments/01-coach-plan-es/swap.py [count]
"""
from __future__ import annotations

import json
import sys

from lab import HERE, INTENSITY, POSSESSION, REFERENCE, EXPERIMENT, Lab, mean_of, numbers, roles, seeds, spec, table, versus

count = int(sys.argv[1]) if len(sys.argv) > 1 else 6
dev = seeds(EXPERIMENT, "train", count, 0)
front = [7, 8, 9, 10, 11]
variants = [
    POSSESSION,
    spec("numbers", values=numbers("intensity")),
    spec("attack-anchors", role_changes=roles("intensity", ["attack"])),
    spec("defend-anchors", role_changes=roles("intensity", ["defend"])),
    spec("duties", role_changes=roles("intensity", ["duty"])),
    spec("attack+duties", role_changes=roles("intensity", ["attack", "duty"])),
    spec("front5-attack+duty", role_changes=roles("intensity", ["attack", "duty"], front)),
    spec("abilities", abilities=REFERENCE["abilities"]["intensity"]),
    spec("all-roles", role_changes=roles("intensity", ["home", "attack", "defend", "duty"])),
    spec("all-but-abilities", values=numbers("intensity"), role_changes=roles("intensity", ["home", "attack", "defend", "duty"])),
    {"label": "intensity-mirror", "plan": "intensity"},
]
measures = ["shots", "shotsAgainst", "goals", "conceded", "fitness", "possession", "territory", "finalThird", "passes", "turnovers", "offsides", "coach"]

with Lab("trace") as lab:
    rows = versus(lab, variants, [INTENSITY], dev)
    print(f"seeds {dev[0]}..{dev[-1]} ({count} openings, both ends, 900 s) fresh {lab.fresh} cached {lab.cached}")
    print(table([v["label"] for v in variants], [r[0] for r in rows], measures))
    out = {"seeds": [dev[0], dev[-1]], "seconds": 900, "opponent": "intensity",
           "variants": [{"spec": v, **{m: round(mean_of(r[0], m), 4) for m in measures}} for v, r in zip(variants, rows)]}
    (HERE / "logs").mkdir(exist_ok=True)
    (HERE / "logs/swap.json").write_text(json.dumps(out, indent=1) + "\n")
