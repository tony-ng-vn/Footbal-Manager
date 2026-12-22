"""Shared pieces for the learned-gaze experiment."""
from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, seeds  # noqa: E402,F401

EXPERIMENT = "06-learned-gaze"
REL = str(HERE.relative_to(REPO))
MODULE = f"{REL}/gaze.ts"
REWARD = f"{REL}/reward.ts"
ARTIFACTS = REPO / "artifacts/rl/06-learned-gaze"
BASELINE = {"label": "baseline"}
OPTIONS = ["ahead", "ball", "staleMate", "staleOpponent", "nearOpponent", "left", "right"]
GROUPS = ["receive", "chase", "kick", "support", "defend", "other"]
OBS = 29

# Development seeds for ceilings and diagnostics sit high in the train split,
# far from the rollout seeds, which start at offset 0.
DEV_3V3, DEV_11V11, DEV_RULES, DEV_TRACE = 40_000_000, 41_000_000, 42_000_000, 43_000_000


def gaze_spec(label: str, plan: str | None = None, **params) -> dict:
    spec = {"label": label, "modules": [{"hook": "attention", "module": MODULE, "params": params}]}
    if plan:
        spec["plan"] = plan
    return spec
