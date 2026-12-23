"""Pool every candidate of an evolution run and fit one linear trend per plan number.

Each generation used its own openings, so the fit includes one offset per
generation. Slopes are per search step (the scale in train.py), with their
standard errors. This reads the committed log only. No matches are played.

  python trend.py r1
"""
from __future__ import annotations

import json
import sys

import numpy as np

from lab import HERE
from train import SPACES

run = sys.argv[1]
rows = [json.loads(line) for line in (HERE / "runs" / run / "candidates.jsonl").read_text().splitlines()]
centres = json.loads((HERE / "runs" / run / "centres.json").read_text())
space = SPACES[centres["space"]]
names, start, scale = [s[0] for s in space], np.array([s[1] for s in space]), np.array([s[2] for s in space])
x = (np.array([r["x"] for r in rows]) - start) / scale
generation = np.array([r["generation"] for r in rows])
design = np.column_stack([x] + [(generation == g).astype(float) for g in sorted(set(generation))])
out = {"run": run, "candidates": len(rows), "per": "one search step: " + ", ".join(f"{n} {s:g}" for n, s in zip(names, scale)), "slopes": {}}
for measure in ("fitness", "shots", "shotsAgainst", "territory"):
    y = np.array([r[measure] for r in rows])
    beta = np.linalg.lstsq(design, y, rcond=None)[0]
    s2 = ((y - design @ beta) ** 2).sum() / (len(y) - design.shape[1])
    se = np.sqrt(np.diag(s2 * np.linalg.inv(design.T @ design)))
    out["slopes"][measure] = {n: {"slope": round(float(b), 3), "se": round(float(e), 3)} for n, b, e in zip(names, beta, se)}
    print(f"{measure:12s} " + "  ".join(f"{n} {b:+.2f}±{e:.2f}" for n, b, e in zip(names, beta, se)))
(HERE / "logs").mkdir(exist_ok=True)
(HERE / f"logs/trend-{run}.json").write_text(json.dumps(out, indent=1) + "\n")
