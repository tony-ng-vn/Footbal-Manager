"""Control: evolution strategies on the same actor network, no critic and no gradients.

Fitness is mean goal difference against the baseline from both sides on
openings shared by every candidate in a generation. The run resumes when
started again with the same --name.

Run from the repository root:
  research/intelligence/.venv/bin/python research/rl/experiments/05-offball-mappo/es_control.py --name es1 --generations 40
"""
from __future__ import annotations

import argparse
import json

import numpy as np
import torch

from common import ARTIFACTS, BASELINE, EXPERIMENT, HERE, OBS, spec, write_json
from bridge import Bridge, mlp_from_vector, paired_fitness, seeds
from es import evolve
from ppo import mlp, to_json


def flat(net_json):
    return np.concatenate([np.concatenate([np.array(layer["w"]).ravel(), np.array(layer["b"])]) for layer in net_json["layers"]])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--name", required=True)
    p.add_argument("--generations", type=int, default=40)
    p.add_argument("--population", type=int, default=16)
    p.add_argument("--openings", type=int, default=6)
    p.add_argument("--sigma", type=float, default=.05)
    p.add_argument("--lr", type=float, default=1.)
    p.add_argument("--hidden", type=int, default=32)
    p.add_argument("--bound", type=float, default=3.)
    p.add_argument("--hold", type=int, default=8)
    p.add_argument("--profile", type=str, default=None)
    p.add_argument("--init", type=str, default=None)
    p.add_argument("--seed-offset", type=int, default=30_000_000)
    p.add_argument("--seed", type=int, default=1)
    a = p.parse_args()
    sizes = [OBS, a.hidden, a.hidden, 2]
    torch.manual_seed(a.seed)
    # The same starting point as PPO: random hidden layers and a zero last layer, so generation 0 is the baseline.
    x0 = flat(json.loads(open(a.init).read()) if a.init else to_json(mlp(sizes, last_scale=0.)))
    profile = None
    if a.profile:
        r, d = a.profile.split(":")
        profile = {"range": float(r), "depth": float(d)}
    out = ARTIFACTS / a.name
    log_file = HERE / "logs" / f"{a.name}.jsonl"
    log_file.parent.mkdir(exist_ok=True)
    write_json(out / "config.json", {**vars(a), "std": .4})

    def team(x, label):
        return spec(label, mlp_from_vector(np.asarray(x), sizes), bound=a.bound, hold=a.hold, profile=profile)

    with Bridge() as bridge:
        def fitness(candidates, generation):
            specs = [team(x, f"candidate-{i}") for i, x in enumerate(candidates)]
            scores = paired_fitness(bridge, "3v3", specs, [BASELINE],
                                    seeds(EXPERIMENT, "train", a.openings, a.seed_offset + generation * a.openings), seconds=60)
            with log_file.open("a") as f:
                f.write(json.dumps({"generation": generation + 1, "games": bridge.games, "centre": round(scores[0], 4),
                                    "mean": round(float(np.mean(scores[1:])), 4), "max": round(float(np.max(scores[1:])), 4),
                                    "cpuSeconds": round(bridge.cpu_seconds, 1)}) + "\n")
            return scores

        run = evolve(fitness, x0, out=out, generations=a.generations, population=a.population, sigma=a.sigma, lr=a.lr, seed=a.seed)
    centres = [row["x"] for row in run["history"]] + [run["x"].tolist()]
    for g, x in enumerate(centres):
        write_json(out / "weights" / f"it-{g:03d}.json", mlp_from_vector(np.asarray(x), sizes))
    print(f"done: {run['generation']} generations, {run['evaluations']} candidates", flush=True)


if __name__ == "__main__":
    main()
