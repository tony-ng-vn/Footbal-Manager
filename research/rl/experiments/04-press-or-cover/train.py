"""Fit the gain from covering, from matched continuations.

Each row of states.ts holds one pursuer's private features and the next five
seconds under both choices from the same instant. The target is the
registered reward under cover minus the reward under chase. A small ensemble
regresses that difference. The policy covers where the mean estimate is
above a threshold. Seeds are split into folds, so every estimate that
chooses a threshold comes from nets that never saw that opening.

    python train.py --data states.jsonl [more.jsonl ...] --hold 20 --out specs/round-1.json --label "Round 1"
    python train.py --data windows.jsonl --span 1 --out specs/round-1.json --label "Round 1"
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")
import numpy as np
import torch
from torch import nn

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "train"))
from resampling import bootstrap_sums  # noqa: E402
from ppo import mlp, to_json  # noqa: E402

torch.set_num_threads(1)
HERE = Path(__file__).resolve().parent
MODULE = "research/rl/experiments/04-press-or-cover/choice.ts"
# recovery, shot, forward pass, dangerous progress, goal, any danger, pressed.
# Registered before training: +1 recovery, -1 any danger, -1 more for a conceded goal.
WEIGHTS = np.array([1.0, 0, 0, 0, -1.0, -1.0, 0])


def load(paths: list[str], hold: int, span: str | None = None):
    seeds, obs, gain, took, parts = [], [], [], [], []
    for path in paths:
        with open(path) as f:
            for line in f:
                if not line.strip():
                    continue
                game = json.loads(line)
                # Window rows from windows.ts: the first eligible decision of a turnover window,
                # cover forced on the losing side for `span` seconds against the unchanged minute.
                for w in game.get("windows", []) if span else []:
                    if span not in w["first"]:
                        continue
                    cover, chase = np.array(w["arms"][f"cover@{span}"]), np.array(w["src"])
                    seeds.append(game["seed"])
                    obs.append(w["first"][span]["obs"])
                    gain.append(float(WEIGHTS @ (cover - chase)))
                    took.append(0)
                    parts.append(cover - chase)
                for r in game.get("rows", []) if not span else []:
                    cover, chase = np.array(r["arms"][f"cover@{hold}"]), np.array(r["arms"][f"chase@{hold}"])
                    seeds.append(game["seed"])
                    obs.append(r["obs"])
                    gain.append(float(WEIGHTS @ (cover - chase)))
                    took.append(r["took"])
                    parts.append(cover - chase)
    return np.array(seeds), np.array(obs, dtype=np.float32), np.array(gain, dtype=np.float32), np.array(took), np.array(parts)


def fit(x, y, sizes, epochs, decay, seed, lr=2e-3, batch=256):
    torch.manual_seed(seed)
    net = mlp(sizes, last_scale=0.1)
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=decay)
    xs, ys = torch.tensor(x), torch.tensor(y)
    rng = np.random.default_rng(seed)
    for _ in range(epochs):
        order = rng.permutation(len(xs))
        for i in range(0, len(order), batch):
            idx = order[i:i + batch]
            loss = nn.functional.mse_loss(net(xs[idx]).squeeze(-1), ys[idx])
            opt.zero_grad()
            loss.backward()
            opt.step()
    return net


def captured(pred, gain, seeds, threshold):
    """Mean registered gain per decision if the policy covers where pred > threshold, with a seed bootstrap."""
    take = pred > threshold
    per = {}
    for s, g, t in zip(seeds, gain, take):
        a = per.setdefault(s, [0.0, 0])
        a[0] += g * t
        a[1] += 1
    net, n = np.array([v[0] for v in per.values()]), np.array([v[1] for v in per.values()])
    rng = np.random.default_rng(7)
    gains, counts = bootstrap_sums(rng, 1000, net, n)
    boots = gains / counts
    return {"threshold": float(threshold), "share": float(take.mean()), "gain": float(net.sum() / n.sum()),
            "boot95": [float(v) for v in np.percentile(boots, [2.5, 97.5])]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", nargs="+", required=True)
    ap.add_argument("--hold", type=int, default=20)
    ap.add_argument("--out", required=True)
    ap.add_argument("--label", default="learned press or cover")
    ap.add_argument("--hidden", default="24,12")
    ap.add_argument("--epochs", type=int, default=30)
    ap.add_argument("--decay", type=float, default=0.05)
    ap.add_argument("--folds", type=int, default=5)
    ap.add_argument("--threshold", type=float, help="fix the threshold instead of choosing it out of fold")
    ap.add_argument("--span", help="read window rows and use cover forced for this many seconds (1 or 5)")
    args = ap.parse_args()

    seeds, x, y, took, parts = load(args.data, args.hold, args.span)
    sizes = [x.shape[1]] + [int(v) for v in args.hidden.split(",")] + [1]
    unique = np.unique(seeds)
    fold = {s: i % args.folds for i, s in enumerate(np.random.default_rng(0).permutation(unique))}
    which = np.array([fold[s] for s in seeds])
    print(f"{len(y)} decisions from {len(unique)} openings. Cover minus chase: mean {y.mean():+.4f}, "
          f"nonzero {np.mean(y != 0):.3f}, positive {np.mean(y > 0):.3f}, negative {np.mean(y < 0):.3f}")
    print(f"oracle (cover exactly when it gains): {np.maximum(y, 0).mean():+.4f} per decision")

    # Out-of-fold predictions: each net predicts only openings it did not train on.
    pred = np.zeros(len(y), dtype=np.float32)
    nets = []
    for k in range(args.folds):
        train = which != k
        net = fit(x[train], y[train], sizes, args.epochs, args.decay, seed=k)
        with torch.no_grad():
            pred[~train] = net(torch.tensor(x[~train])).squeeze(-1).numpy()
        nets.append(net)
    corr = float(np.corrcoef(pred, y)[0, 1])
    grid = [captured(pred, y, seeds, t) for t in [-0.05, 0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.15, 0.2]]
    for g in grid:
        print(f"  threshold {g['threshold']:+.2f}: covers {g['share']:.3f} of decisions, gain {g['gain']:+.4f} "
              f"[{g['boot95'][0]:+.4f}, {g['boot95'][1]:+.4f}]")
    best = max(grid, key=lambda g: g["gain"]) if args.threshold is None else captured(pred, y, seeds, args.threshold)
    print(f"out-of-fold correlation {corr:+.3f}. Chosen threshold {best['threshold']:+.2f}")
    take = pred > best["threshold"]
    detail = {k: float(parts[take][:, i].sum() / len(y)) for i, k in enumerate(["recovery", "shot", "forward", "progress", "goal", "exposed", "pressed"])}
    print("  per decision when covering there:", {k: round(v, 4) for k, v in detail.items()})

    params = {"nets": [to_json(n) for n in nets], "threshold": best["threshold"]}
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    spec = {"label": args.label, "modules": [{"hook": "closeDown", "module": MODULE, "params": params}]}
    out.write_text(json.dumps(spec) + "\n")
    log = {"out": str(out), "data": args.data, "hold": args.hold, "span": args.span, "decisions": int(len(y)), "openings": int(len(unique)),
           "meanGain": float(y.mean()), "oracle": float(np.maximum(y, 0).mean()), "correlation": corr, "grid": grid, "chosen": best,
           "perDecision": detail, "sizes": sizes, "epochs": args.epochs, "decay": args.decay, "sourceCovered": float(took.mean())}
    with open(HERE / "logs" / "training.jsonl", "a") as f:
        f.write(json.dumps(log) + "\n")
    print("wrote", out)


if __name__ == "__main__":
    (HERE / "logs").mkdir(exist_ok=True)
    main()
