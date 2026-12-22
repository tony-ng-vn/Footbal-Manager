"""Choose where the next round starts: the plan with the highest fitness in a comparison log.

  python pick_start.py logs/compare-bridge.json runs/r2-start.json

The reference plan is never chosen (a round that starts there is round one again).
"""
from __future__ import annotations

import json
import sys

from lab import NUMBERS, REFERENCE

log = json.loads(open(sys.argv[1]).read())
rows = [v for v in log["variants"] if v["spec"].get("planValues")]
best = max(rows, key=lambda v: v["fitness"])
values = {k: best["spec"]["planValues"].get(k, REFERENCE["possession"][k]) for k in NUMBERS}
open(sys.argv[2], "w").write(json.dumps(values, indent=1) + "\n")
print("start from", best["spec"]["label"], values, "fitness", best["fitness"])
