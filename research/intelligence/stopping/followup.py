"""Controlled follow-up to 002. No test data, deployment inference or UI here."""
import argparse
import json
from pathlib import Path
from time import perf_counter

import numpy as np
import torch
from torch import nn

from train import SLOTS, LOSS, tensors, stops, targets, export, publish

ROOT = Path("artifacts/stopping")
DELAY = torch.arange(SLOTS)
FUTURE = DELAY[:, None] + DELAY
VALID = FUTURE < SLOTS


def projected(x, pace):
    # During the estimated run-up the opponent keeps moving. After the kick
    # estimate when ball and opponent will be level along the passing line.
    d, t, speeds = np.array(pace).T
    kick = torch.from_numpy(np.interp(3 * x[:, :, 1].numpy(), d, t)).float()
    vx = 6 * x[:, :, 4]
    arrival = kick + (20 * x[:, :, 2] + vx * kick).clamp(min=0) / (speeds.mean().item() - vx)
    offset = 8 * x[:, :, 3] + arrival * 6 * x[:, :, 5]
    # Signed separation in metres. No threshold recommends a decision.
    return torch.cat((x, offset.unsqueeze(2)), dim=2)


def labels_at_delays(y):
    # From each sighting i, supervise all delays d still possible at i.
    # Labels outside the remaining time are masked out in both loss and choice.
    return y[:, FUTURE.clamp(max=SLOTS - 1)]


def error(logits, labels, curve):
    if not curve:
        return LOSS(logits, labels)
    pointwise = nn.functional.binary_cross_entropy_with_logits(logits, labels, reduction="none")
    return (pointwise * VALID).sum() / (len(logits) * VALID.sum())


@torch.no_grad()
def assess(logits, y, curve, epoch):
    if curve:
        delays = logits.masked_fill(~VALID, -torch.inf).argmax(2)
        idx = torch.where(delays == 0, DELAY, SLOTS).amin(1)
        labels = labels_at_delays(y)
    else:
        idx = stops(logits)
        labels = targets(logits, y)
    hits = nn.functional.pad(y, (0, 1))[torch.arange(len(y)), idx]
    gained = ((hits == 1) & (y[:, 0] == 0)).sum().item()
    lost = ((hits == 0) & (y[:, 0] == 1)).sum().item()
    return dict(epoch=epoch, received=int(hits.sum()), gained=gained, lost=lost,
                delayed=(idx > 0).sum().item(), bce=error(logits, labels, curve).item()), idx


def fit(x, y, xv, yv, seed, curve, copies, opening_only):
    torch.manual_seed(seed)
    net = nn.Sequential(nn.Linear(x.size(-1), 16), nn.Tanh(), nn.Linear(16, SLOTS if curve else 2))
    optimizer = torch.optim.Adam(net.parameters(), lr=.01)
    n = len(x) // copies
    assert n == 4000 and len(yv) == 800
    if curve:
        labels = labels_at_delays(y)
    history, best_key, best = [], None, None
    for epoch in range(1, 41):
        if not curve:
            with torch.no_grad():
                labels = targets(net(x), y)
        # Same 32 Adam steps per epoch. Five copies of one start stay together.
        for indices in torch.randperm(n).split(128):
            if copies > 1:
                indices = (indices[:, None] * copies + torch.arange(copies)).flatten()
            logits = net(x[indices])
            if opening_only and curve:
                loss = LOSS(logits[:, 0], y[indices])
            else:
                loss = error(logits, labels[indices], curve)
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
        with torch.no_grad():
            val = net(xv)
            if opening_only and curve:
                # Baseline commits once to the best of 11 delays.
                chosen = val[:, 0].argmax(1)
                hits = yv[torch.arange(len(yv)), chosen]
                metrics = dict(epoch=epoch, received=int(hits.sum()),
                               gained=int(((hits == 1) & (yv[:, 0] == 0)).sum()),
                               lost=int(((hits == 0) & (yv[:, 0] == 1)).sum()),
                               delayed=int((chosen > 0).sum()), bce=LOSS(val[:, 0], yv).item())
            else:
                metrics, chosen = assess(val, yv, curve, epoch)
            history.append(metrics)
            key = (metrics["received"], -metrics["bce"])
            if best_key is None or key > best_key:
                best_key = key
                best = dict(**metrics, weights=export(net), stops=chosen.tolist())
    return dict(seed=seed, best=best, history=history)


def run(args):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    copies = 5 if args.matched else 1
    data = json.loads((ROOT / ("matched.json" if args.matched else "data.json")).read_bytes())
    if args.matched:
        for i, r in enumerate(data["train"]):
            assert r["seed"] == 101000 + i // 5 and r["runTicks"] == 4 * (i % 5)
    pace = json.loads((ROOT / "pace.json").read_bytes())
    curve = args.objective == "curve"
    sight = "snapshot" if args.opening else "repeated"
    x, y = tensors(data["train"], sight)
    xv, yv = tensors(data["validation"], sight)
    if args.projection:
        x, xv = projected(x, pace), projected(xv, pace)
    tag = "-".join((args.objective, "projected" if args.projection else "raw",
                    "matched" if args.matched else "single", sight))
    folder = ROOT / "followup"
    folder.mkdir(exist_ok=True)
    for seed in (17, 41, 73):
        start = perf_counter()
        result = fit(x, y, xv, yv, seed, curve, copies, args.opening)
        publish(folder / f"{tag}-{seed}.json", dict(**vars(args), **result))
        b = result["best"]
        print(tag, seed, "best", b["epoch"], "received", b["received"], "rescued", b["gained"],
              "lost", b["lost"], "delayed", b["delayed"], "seconds", round(perf_counter() - start, 2), flush=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("objective", choices=["pair", "curve"])
    cli.add_argument("--matched", action="store_true")
    cli.add_argument("--projection", action="store_true")
    cli.add_argument("--opening", action="store_true")
    run(cli.parse_args())
