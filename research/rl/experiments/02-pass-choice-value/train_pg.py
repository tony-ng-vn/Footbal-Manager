"""Policy-gradient variant: sample among options, reward the next ten seconds.

While collecting, every option's score gets Gaussian noise, so the player
sometimes plays a different option. Each scored option is one step whose
reward is the team's goals minus goals conceded in the following ten
seconds (reward.ts). A clipped PPO update moves the same 16 linear weights.
The first policy is the baseline (zero weights).

  python train_pg.py --name pg --iterations 60
"""
from __future__ import annotations

import argparse
import json
import time

import numpy as np
import torch

from common import BASELINE, EXPERIMENT, HERE, NAMES, REL, SIZE, TRAIN, Bridge, job, network, seeds
from ppo import PPO, collect, mlp, to_json

parser = argparse.ArgumentParser()
parser.add_argument("--name", default="pg")
parser.add_argument("--iterations", type=int, default=60)
parser.add_argument("--seeds", type=int, default=24, help="openings per update, each played from both sides")
parser.add_argument("--std", type=float, default=.5)
parser.add_argument("--lr", type=float, default=3e-3)
parser.add_argument("--horizon", type=float, default=10.)
parser.add_argument("--entropy", type=float, default=0.)
args = parser.parse_args()

torch.manual_seed(1)
actor, critic = mlp([SIZE, 1], last_scale=0.), mlp([SIZE, 16, 1])
learner = PPO(actor, critic, head="gaussian", lr=args.lr, critic_lr=1e-3, epochs=4, minibatch=8192, seed=1)
log = HERE / "logs" / f"{args.name}.training.jsonl"
log.parent.mkdir(exist_ok=True)
start = 0
if log.exists():  # resume from the last saved weights (the optimizer restarts)
    rows = [json.loads(line) for line in log.read_text().splitlines()]
    if rows:
        start = rows[-1]["iteration"] + 1
        with torch.no_grad():
            actor[0].weight.copy_(torch.tensor([rows[-1]["after"]]))

with Bridge() as bridge:
    for it in range(start, args.iterations):
        started = time.monotonic()
        before = actor[0].weight.detach().flatten().tolist()
        spec = network(to_json(actor), "pg", std=args.std)
        seed_list = seeds(EXPERIMENT, "train", args.seeds, TRAIN[args.name] + args.seeds * it)
        jobs = [job("3v3", spec if side == 0 else BASELINE, BASELINE if side == 0 else spec, seed, seconds=60,
                    collect=[side == 0, side == 1], noise=1000 * it + k, reward=f"{REL}/reward.ts",
                    rewardParams={"horizon": args.horizon})
                for k, seed in enumerate(seed_list) for side in (0, 1)]
        results = bridge.run(jobs)
        gd = float(np.mean([r["score"][i % 2] - r["score"][1 - i % 2] for i, r in enumerate(results)]))
        stats = learner.update(collect(results), std=args.std)
        if stats["logp_error"] > 1e-3:
            raise AssertionError(f"TypeScript and torch disagree on log-probabilities: {stats['logp_error']}")
        for r in results:
            r.pop("steps", None)
        row = {"iteration": it, "gd_exploring": round(gd, 4), "games": len(jobs),
               "cpuSeconds": round(sum(r["ms"] for r in results) / 1000, 1), "seeds": [seed_list[0], seed_list[-1]],
               **{k: (round(v, 6) if isinstance(v, float) else v) for k, v in stats.items()},
               "x": [round(v, 6) for v in before], "after": [round(float(v), 6) for v in actor[0].weight.detach().flatten()]}
        with log.open("a") as f:
            f.write(json.dumps(row) + "\n")
        top = sorted(zip(NAMES, row["after"]), key=lambda p: -abs(p[1]))[:3]
        print(f"it {it + 1}/{args.iterations} gd(exploring) {gd:+.3f} steps {stats['steps']} kl {stats['kl']:.4f} "
              f"explained {stats['explained']:.3f} logp_err {stats['logp_error']:.1e} "
              f"top {', '.join(f'{n} {w:+.2f}' for n, w in top)} {time.monotonic() - started:.1f} s", flush=True)
    print(f"{bridge.games} games, {bridge.cpu_seconds:.0f} cpu s", flush=True)
