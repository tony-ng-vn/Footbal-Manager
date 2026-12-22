"""Shared pieces for the off-ball experiment: paths, specs and the mirrored actor."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO  # noqa: E402

EXPERIMENT = "05-offball-mappo"
REL = str(HERE.relative_to(REPO))
MODULE = f"{REL}/offball.ts"
REWARD = f"{REL}/reward.ts"
ARTIFACTS = REPO / "artifacts/rl" / EXPERIMENT
# The label is the scoreboard name in recorded clips. It does not change the match.
BASELINE = {"label": "Hand-written"}
OBS, STATE = 36, 34
# Must match LATERAL in offball.ts.
LATERAL = [1, 3, 5, 7, 10, 12, 14, 18, 22, 26, 30, 34]


def spec(label: str, net: dict | None, *, std: float = .4, bound: float = 3., hold: int = 8, profile: dict | None = None) -> dict:
    """A team whose off-ball players add the learned offset to the hand-written target."""
    params = {"std": std, "bound": bound, "hold": hold}
    if net is not None:
        params["net"] = net
    out = {"label": label, "modules": [{"hook": "support", "module": MODULE, "params": params}]}
    if profile:
        out["profile"] = profile
    return out


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1) + "\n")


def symmetric(net):
    """The torch twin of `command` in offball.ts: forward part even, lateral part odd under a mirror."""
    import torch
    from torch import nn

    class Symmetric(nn.Module):
        def __init__(self):
            super().__init__()
            self.net = net
            sign = torch.ones(OBS)
            sign[LATERAL] = -1
            self.register_buffer("sign", sign)

        def forward(self, obs):
            a, b = self.net(obs), self.net(obs * self.sign)
            return torch.stack([(a[:, 0] + b[:, 0]) / 2, (a[:, 1] - b[:, 1]) / 2], 1)

    return Symmetric()
