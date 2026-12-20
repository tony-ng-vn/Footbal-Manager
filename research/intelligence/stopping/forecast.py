"""Learn a distribution of future boot clearances. No decision labels are used here."""
import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path("artifacts/stopping")
SEEDS = (17, 41, 73)


def read(name):
    return json.loads((ROOT / (name + ".json")).read_bytes())


def features(openings):
    # Each row is one current sighting and a proposed delay. Assume a coasting
    # rival for a rough crossing estimate, then learn the actual separation.
    distance, contact, speeds = np.asarray(read("pace")).T
    length, d, along, across, vx, vy = (openings * [20, 3, 20, 8, 6, 6]).T
    kick = np.interp(d, distance, contact)[:, None] + np.arange(11) * .1
    along, across, vx, vy, length = [v[:, None] + 0*kick for v in (along, across, vx, vy, length)]
    foot = .4 / np.hypot(along, across)
    arrival = kick + (along*(1-foot) + vx*kick) / (speeds.mean()-vx)
    gap = across*(1-foot) + vy*arrival
    return np.stack([kick, along, across, vx, vy, arrival, gap, across+vy*kick, across+vy*arrival, length], axis=-1)


def intermediate():
    rows = [r for seed in range(101000, 105000, 1000) for r in read(f"clearance/{seed}-intermediate")]
    assert [r["seed"] for r in rows] == list(range(101000, 105000))
    return rows


def training_data(wide=False):
    observations = [row for seed in range(101000, 105000, 1000) for row in read(f"clearance/{seed}")]
    assert [r["seed"] for r in observations] == list(range(101000, 105000))
    x = features(np.array([r["x"] for r in observations]))
    shots = np.array([r["shots"] for r in observations], dtype=np.float32).transpose(0, 2, 1, 3)
    if wide:
        extra = intermediate()
        assert all(a["x"] == b["x"] for a, b in zip(extra, observations))
        merged = np.empty((len(shots), 11, 9, 3), dtype=np.float32)
        merged[:, :, ::2] = shots
        merged[:, :, 1::2] = np.array([r["shots"] for r in extra], dtype=np.float32).transpose(0, 2, 1, 3)
        shots = merged
    return x, shots[..., 0], shots[..., 1]


def train(seed, crossfit, wide):
    import torch
    from torch import nn
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    folder = ROOT / "wide" if wide else ROOT
    folder.mkdir(exist_ok=True)
    features_all, distance, _ = training_data(wide)
    x = torch.tensor(features_all[:, :, :9], dtype=torch.float32).contiguous()
    d = torch.tensor(distance, dtype=torch.float32)
    # The outputs predict alternative responses. All are evaluated
    # on every view. No input indicates which branch the rival will follow.
    def fit(train_x, train_d):
        torch.manual_seed(seed)
        std, mu = torch.std_mean(train_x, dim=(0, 1))
        inputs = (train_x - mu) / std
        observed = torch.isfinite(train_d)
        target = train_d.nan_to_num()
        model = nn.Sequential(nn.Linear(9, 64), nn.SiLU(), nn.Linear(64, 64), nn.SiLU(), nn.Linear(64, train_d.shape[-1]))
        opt = torch.optim.AdamW(model.parameters(), lr=.007)
        schedule = torch.optim.lr_scheduler.CosineAnnealingLR(opt, 40, eta_min=.0005)
        for _ in range(40):
            for ids in torch.randperm(len(inputs)).split(128):
                pred = model(inputs[ids])
                error = nn.functional.smooth_l1_loss(pred, target[ids], beta=.05, reduction="none")
                loss = (error * observed[ids]).mean()
                opt.zero_grad(set_to_none=True)
                loss.backward()
                opt.step()
            schedule.step()
        return model.eval(), mu, std

    model, mu, std = fit(x, d)
    layers = [[layer.weight.detach().flatten().tolist(), layer.bias.detach().tolist()] for layer in model[::2]]
    (folder / f"net-{seed}.json").write_text(json.dumps(dict(mu=mu.tolist(), std=std.tolist(), layers=layers)))
    for name, rows in [("train", x), ("val", torch.tensor(features(np.array(
            [r["x"][0] for r in read("data")["validation"]]))[:, :, :9], dtype=torch.float))]:
        with torch.no_grad():
            np.save(folder / f"d-{name}-{seed}.npy", model((rows-mu)/std).numpy())
    if crossfit:
        # The tree learner gets forecasts from nets that never saw the example.
        unseen = torch.zeros_like(d)
        for fold in range(3):
            ix = torch.arange(len(x)) % 3 == fold
            sub, centre, scale = fit(x[~ix], d[~ix])
            with torch.no_grad():
                unseen[ix] = sub((x[ix] - centre) / scale)
        np.save(folder / f"oof-{seed}.npy", unseen.numpy())


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--seed", choices=SEEDS, default=17, type=int)
    cli.add_argument("--crossfit", action="store_true")
    cli.add_argument("--wide", action="store_true")
    args = cli.parse_args()
    train(args.seed, args.crossfit, args.wide)
