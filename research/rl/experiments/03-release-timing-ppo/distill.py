"""Fit the release policy to branch outcomes.

oracle.ts logs, for every release opportunity on a path that was played
without foresight, what the next seconds brought after each choice from the
same moment. This file regresses the difference to `go` on the private
observation and turns the fit into the module's network: defer only where
the predicted difference clears a margin. Cross-validation is by opening.

  python distill.py fit --logs a.jsonl b.jsonl --out specs/fitted.json [--window full] [--margin 0.02]
  python distill.py cv  --logs a.jsonl b.jsonl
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

torch.set_num_threads(1)
HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
REL = str(HERE.relative_to(REPO))
W = np.array([1, -1, .05, -.1, 0, 0, 0, 0])  # the registered weights, in the order of oracle.ts `fields`
CHOICES = ["delay", "reconsider"]


def load(paths, window="full", weights=W):
    obs, diff, seed, kick, behaviour = [], [], [], [], []
    for path in paths:
        for line in open(path):
            if not line.strip():
                continue
            g = json.loads(line)
            if g["mode"] == "oracle":
                raise ValueError(f"{path}: an oracle path is selected on the future. Fit on go or policy logs only")
            for row in g["rows"]:
                if not row["out"]:
                    continue
                go = np.array(row["out"]["go"][window]) @ weights
                obs.append(row["obs"])
                diff.append([np.array(row["out"][c][window]) @ weights - go if c in row["out"] else np.nan for c in CHOICES])
                seed.append(g["seed"])
                kick.append(row["action"])
                behaviour.append(row["chosen"])
    return np.array(obs, np.float32), np.array(diff, np.float32), np.array(seed), np.array(kick), np.array(behaviour)


def fit(obs, diff, hidden=24, epochs=300, lr=3e-3, decay=1e-2, seed=0, linear=False):
    torch.manual_seed(seed)
    x, y = torch.tensor(obs), torch.tensor(diff)
    net = nn.Sequential(nn.Linear(x.shape[1], y.shape[1])) if linear else \
        nn.Sequential(nn.Linear(x.shape[1], hidden), nn.Tanh(), nn.Linear(hidden, y.shape[1]))
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=decay)
    for _ in range(epochs):
        opt.zero_grad()
        loss = nn.functional.mse_loss(net(x), y)
        loss.backward()
        opt.step()
    return net


def gain(pred, diff, margin):
    """Mean realized difference to always going, per opportunity, when deferring where the prediction clears the margin."""
    best = pred.argmax(1)
    take = pred.max(1) > margin
    realized = np.where(take, diff[np.arange(len(diff)), best], 0.)
    return float(realized.mean()), float(take.mean())


def cross_validate(obs, diff, seeds, folds=5, **kw):
    order = np.unique(seeds)
    rng = np.random.default_rng(0)
    rng.shuffle(order)
    pred = np.zeros_like(diff)
    for f in range(folds):
        held = np.isin(seeds, order[f::folds])
        net = fit(obs[~held], diff[~held], **kw)
        with torch.no_grad():
            pred[held] = net(torch.tensor(obs[held])).numpy()
    return pred


def report(obs, diff, seeds, kick, label, **kw):
    pred = cross_validate(obs, diff, seeds, **kw)
    oracle = float(np.maximum(diff.max(1), 0).mean())
    always = diff.mean(0)
    r = [float(np.corrcoef(pred[:, i], diff[:, i])[0, 1]) for i in range(diff.shape[1])]
    out = {"model": label, "rows": len(diff), "openings": int(len(np.unique(seeds))), "foresight": round(oracle, 4),
           "alwaysDelay": round(float(always[0]), 4), "alwaysReconsider": round(float(always[1]), 4),
           "heldOutCorrelation": [round(v, 3) for v in r], "margins": {}}
    for margin in (0., .01, .02, .04, .08):
        g, rate = gain(pred, diff, margin)
        # Opening-clustered standard error of the per-opportunity gain.
        best, take = pred.argmax(1), pred.max(1) > margin
        realized = np.where(take, diff[np.arange(len(diff)), best], 0.)
        per = np.array([realized[seeds == s].sum() for s in np.unique(seeds)])
        se = per.std(ddof=1) * np.sqrt(len(per)) / len(diff)
        out["margins"][str(margin)] = {"gain": round(g, 4), "se": round(float(se), 4), "deferRate": round(rate, 3)}
    return out


def to_spec(net, margin, temperature, kicks, max_wait, label):
    """Logits [0, (d_delay - margin) / T, (d_reconsider - margin) / T]: the greedy choice defers only above the margin."""
    layers = [m for m in net if isinstance(m, nn.Linear)]
    out = []
    for i, m in enumerate(layers):
        w, b = m.weight.detach().double().numpy(), m.bias.detach().double().numpy()
        if i == len(layers) - 1:
            w = np.vstack([np.zeros((1, w.shape[1])), w / temperature])
            b = np.concatenate([[0.], (b - margin) / temperature])
        out.append({"w": w.tolist(), "b": b.tolist()})
    return {"label": label, "modules": [{"hook": "release", "module": f"{REL}/release.ts",
                                         "params": {"net": {"activation": "tanh", "layers": out}, "kicks": kicks, "maxWait": max_wait}}]}


def rule_search(obs, diff, kick):
    """Low-dimensional control: the best lane and arrival thresholds for holding a pass, on logged branch outcomes."""
    lane_i, arrival_i, waited_i = 16, 35, 34  # laneNow, rivalArrival, waited in features.ts
    rows = kick == "pass"
    o, d = obs[rows], diff[rows]
    best = None
    for ci, name in enumerate(CHOICES):
        for lane in np.arange(.1, 1.01, .1):
            for arrival in (0., .25, .5, .75, 1., 1.5):
                take = (o[:, lane_i] < lane) & (3 * o[:, arrival_i] > arrival) & (o[:, waited_i] < .3 - 1e-9)
                if take.mean() < .05:
                    continue
                g = float(d[take, ci].sum() / len(d))
                if best is None or g > best["gain"]:
                    best = {"gain": round(g, 5), "rate": round(float(take.mean()), 3), "lane": round(float(lane), 2),
                            "arrival": arrival, "defer": name, "passes": int(len(d)), "rulesTried": 120}
    return best


def main():
    p = argparse.ArgumentParser()
    p.add_argument("command", choices=["cv", "fit", "rule"])
    p.add_argument("--logs", nargs="+", required=True)
    p.add_argument("--window", default="full")
    p.add_argument("--kicks", default="pass,shoot,carry")
    p.add_argument("--margin", type=float, default=.02)
    p.add_argument("--temperature", type=float, default=.05)
    p.add_argument("--max-wait", type=float, default=1.)
    p.add_argument("--hidden", type=int, default=24)
    p.add_argument("--epochs", type=int, default=300)
    p.add_argument("--decay", type=float, default=1e-2)
    p.add_argument("--label", default="fitted")
    p.add_argument("--out")
    a = p.parse_args()
    kicks = a.kicks.split(",")
    obs, diff, seeds, kick, _ = load(a.logs, a.window)
    keep = np.isin(kick, kicks) & ~np.isnan(diff).any(1)
    obs, diff, seeds, kick = obs[keep], diff[keep], seeds[keep], kick[keep]
    if a.command == "cv":
        rows = [report(obs, diff, seeds, kick, "linear", linear=True, epochs=a.epochs, decay=a.decay),
                report(obs, diff, seeds, kick, f"mlp{a.hidden}", hidden=a.hidden, epochs=a.epochs, decay=a.decay)]
        for k in np.unique(kick):
            rows.append({"kick": k, **report(obs[kick == k], diff[kick == k], seeds[kick == k], kick[kick == k], f"mlp{a.hidden}",
                                             hidden=a.hidden, epochs=a.epochs, decay=a.decay)})
        text = json.dumps({"window": a.window, "logs": a.logs, "reports": rows}, indent=1)
        if a.out:
            Path(a.out).write_text(text + "\n")
        print(text)
    elif a.command == "rule":
        best = rule_search(obs, diff, kick)
        rule = {"lane": best["lane"], "arrival": best["arrival"], "wait": .3, "defer": best["defer"]}
        spec = {"label": a.label, "modules": [{"hook": "release", "module": f"{REL}/release.ts",
                                               "params": {"rule": rule, "kicks": ["pass"], "maxWait": a.max_wait}}]}
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_text(json.dumps(spec) + "\n")
        print(json.dumps(best))
    else:
        net = fit(obs, diff, hidden=a.hidden, epochs=a.epochs, decay=a.decay)
        spec = to_spec(net, a.margin, a.temperature, kicks, a.max_wait, a.label)
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_text(json.dumps(spec) + "\n")
        with torch.no_grad():
            pred = net(torch.tensor(obs)).numpy()
        print(json.dumps({"rows": len(diff), "trainGain": gain(pred, diff, a.margin), "out": a.out}))


if __name__ == "__main__":
    main()
