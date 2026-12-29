"""Shared pieces for experiment 02: the spec builder, seed blocks and a paired scorer."""
from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

import numpy as np  # noqa: E402

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, paired_jobs, seeds  # noqa: E402,F401

EXPERIMENT = "02-pass-choice-value"
REL = str(HERE.relative_to(REPO))
OUT = REPO / "artifacts/rl" / EXPERIMENT
BASELINE = {"label": "baseline"}
# Mirrors `inputs` in value.ts. Kept here only to label logs and charts.
NAMES = ["shoot:always", "shoot:pressure", "shoot:near goal", "shoot:open lane", "shoot:square on",
         "pass:always", "pass:pressure", "pass:near goal", "pass:progress", "pass:open lane", "pass:space",
         "pass:length", "pass:stale look", "carry:progress", "carry:open lane", "carry:space",
         "shoot:turn needed", "pass:turn needed", "carry:turn needed"]
SIZE = len(NAMES)
LEGACY = 16  # rounds 1 to 3 trained the first 16 inputs only

# Train-split offsets (added to 200,000,000). Each use owns a disjoint block.
TRAIN = {"probe": 40_000_000, "es1": 0, "es2": 5_000_000, "pg": 10_000_000, "es3": 15_000_000, "es4": 20_000_000,
         "pg2": 25_000_000, "es5": 30_000_000, "test": 45_000_000}


def linear(w, label: str, std: float = 0., scale: float = 1., open_play: bool = False) -> dict:
    """A team whose option scores are the hand-written ones plus w . features."""
    w = [round(float(v), 6) for v in w]
    if len(w) not in (SIZE, LEGACY):
        raise ValueError(f"Expected {SIZE} or {LEGACY} weights")
    params: dict = {"net": {"layers": [{"w": [w], "b": [0.]}]}}
    if std:
        params["std"] = std
    if scale != 1.:
        params["scale"] = scale
    if open_play:
        params["openPlay"] = True  # no correction at restarts
    return {"label": label, "modules": [{"hook": "value", "module": f"{REL}/value.ts", "params": params}]}


def network(net: dict, label: str, std: float = 0., scale: float = 1.) -> dict:
    params: dict = {"net": net}
    if std:
        params["std"] = std
    if scale != 1.:
        params["scale"] = scale
    return {"label": label, "modules": [{"hook": "value", "module": f"{REL}/value.ts", "params": params}]}


KEYS = ("goals", "shots", "passes", "direct", "completed", "turnovers", "recoveries", "carries", "possession", "territory")


def paired_table(bridge: Bridge, specs: list[dict], opponents: list[dict], seed_list: list[int], seconds: int = 60):
    """Goal difference and a few team metrics per candidate, on common seeds from both sides.

    Returns (gd[c, seed], metrics[c] dict of per-game means). gd is averaged over sides and opponents per seed.
    """
    jobs, index = paired_jobs("3v3", specs, opponents, seed_list, seconds=seconds)
    # choose.py also accepts arbitrary --extra policies. Only this experiment's
    # value module and built-in teams have been checked for deterministic reuse.
    def deterministic(module):
        params = module.get("params", {})
        return module.get("module") == f"{REL}/value.ts" and isinstance(params, dict) and not params.get("std")

    results = bridge.run(jobs, cache_module=deterministic)
    per = len(jobs) // len(specs)
    gd = np.zeros((len(specs), len(seed_list)))
    metrics = [{k: 0. for k in KEYS + ("conceded", "shotsAgainst", "bursts", "concentrated")} for _ in specs]
    bursts = np.zeros((len(specs), len(seed_list)))  # contact bursts per game, per opening
    where = {s: i for i, s in enumerate(seed_list)}
    for (c, side), result, j in zip(index, results, jobs):
        gd[c, where[j["seed"]]] += (result["score"][side] - result["score"][1 - side]) / (per / len(seed_list))
        mine, theirs = result["metrics"][side], result["metrics"][1 - side]
        for k in KEYS:
            metrics[c][k] += mine[k] / per
        metrics[c]["conceded"] += theirs["goals"] / per
        metrics[c]["shotsAgainst"] += theirs["shots"] / per
        flags = result["flags"][side]
        metrics[c]["bursts"] += flags["contactBursts"] / per
        metrics[c]["concentrated"] += len(flags["concentrated"]) / per
        bursts[c, where[j["seed"]]] += flags["contactBursts"] / (per / len(seed_list))
    for c, m in enumerate(metrics):
        m["burstsPerSeed"] = bursts[c]
    return gd, metrics
