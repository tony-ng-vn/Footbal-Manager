"""Multi-agent PPO for off-ball positions: one shared actor, one centralized critic.

Every off-ball player of the learning team runs the same actor on its own
private belief. The critic reads the true match state from reward.ts and is
used only here, to estimate advantages. It never reaches a player.

Run from the repository root. The run resumes from its last finished
iteration when started again with the same --name:
  research/intelligence/.venv/bin/python research/rl/experiments/05-offball-mappo/train.py --name r1 --iterations 60
"""
from __future__ import annotations

import argparse
import json
import time

import numpy as np
import torch

from common import ARTIFACTS, BASELINE, EXPERIMENT, HERE, OBS, REWARD, STATE, spec, symmetric, write_json
from bridge import Bridge, job, seeds
from ppo import PPO, collect, from_json, mlp, to_json


def parse():
    p = argparse.ArgumentParser()
    p.add_argument("--name", required=True)
    p.add_argument("--iterations", type=int, default=60)
    p.add_argument("--openings", type=int, default=96, help="training openings per iteration, each played from both sides")
    p.add_argument("--seed-offset", type=int, default=0, help="offset into the train split, distinct per run")
    p.add_argument("--std", type=float, default=.4)
    p.add_argument("--std-end", type=float, default=None, help="anneal the exploration noise linearly to this value")
    p.add_argument("--bound", type=float, default=3.)
    p.add_argument("--hold", type=int, default=8)
    p.add_argument("--hidden", type=int, default=32)
    p.add_argument("--gamma", type=float, default=.95, help="discount per second of match time")
    p.add_argument("--lam", type=float, default=.95)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--critic-lr", type=float, default=1e-3)
    p.add_argument("--epochs", type=int, default=4)
    p.add_argument("--shots", type=float, default=0., help="pre-registered shaping: reward per shot for and against")
    p.add_argument("--profile", type=str, default=None, help="base two-number profile as range:depth")
    p.add_argument("--opponents", type=str, default="baseline",
                   help="comma list of baseline, self, or range:depth profiles. Never the held-out panel")
    p.add_argument("--init", type=str, default=None, help="actor weights to start from")
    p.add_argument("--eval-every", type=int, default=10)
    p.add_argument("--eval-openings", type=int, default=96)
    p.add_argument("--seed", type=int, default=1)
    return p.parse_args()


def profile_arg(text):
    r, d = text.split(":")
    return {"range": float(r), "depth": float(d)}


def main():
    a = parse()
    out = ARTIFACTS / a.name
    (out / "weights").mkdir(parents=True, exist_ok=True)
    log_file = HERE / "logs" / f"{a.name}.jsonl"
    log_file.parent.mkdir(exist_ok=True)
    torch.manual_seed(a.seed)
    net = from_json(json.loads(open(a.init).read())) if a.init else mlp([OBS, a.hidden, a.hidden, 2], last_scale=0.)
    actor, critic = symmetric(net), mlp([STATE, 64, 64, 1])
    learner = PPO(actor, critic, head="gaussian", lr=a.lr, critic_lr=a.critic_lr, gamma=a.gamma, lam=a.lam, epochs=a.epochs,
                  minibatch=4096, hz=20, central=True, seed=a.seed)
    iteration, games, cpu = 0, 0, 0.
    state_file = out / "state.pt"
    if state_file.exists():
        state = torch.load(state_file, weights_only=False)
        net.load_state_dict(state["net"])
        critic.load_state_dict(state["critic"])
        learner.opt.load_state_dict(state["opt"])
        learner.generator.set_state(state["generator"])
        iteration, games, cpu = state["iteration"], state["games"], state["cpu"]
        print(f"resuming {a.name} at iteration {iteration}", flush=True)
    else:
        write_json(out / "weights" / "it-000.json", to_json(net))
        write_json(out / "config.json", vars(a))
    base_profile = profile_arg(a.profile) if a.profile else None
    opponents = a.opponents.split(",")
    dev = seeds(EXPERIMENT, "train", a.eval_openings, 45_000_000)

    def learner_spec(std, net_json):
        return spec("learner", net_json, std=std, bound=a.bound, hold=a.hold, profile=base_profile)

    def opponent_spec(name, net_json):
        if name == "baseline":
            return BASELINE
        if name == "self":
            return spec("self", net_json, std=a.std, bound=a.bound, hold=a.hold, profile=base_profile)
        return {"label": "profile-" + name, "profile": profile_arg(name)}

    with Bridge() as bridge:
        while iteration < a.iterations:
            started = time.monotonic()
            frac = iteration / max(1, a.iterations - 1)
            std = a.std if a.std_end is None else a.std + (a.std_end - a.std) * frac
            weights = to_json(net)
            me = learner_spec(std, weights)
            jobs, sides = [], []
            train_seeds = seeds(EXPERIMENT, "train", a.openings, a.seed_offset + iteration * a.openings)
            for k, seed in enumerate(train_seeds):
                them = opponent_spec(opponents[k % len(opponents)], weights)
                for side in (0, 1):
                    jobs.append(job("3v3", them if side else me, me if side else them, seed, seconds=60,
                                    collect=[side == 0, side == 1], noise=a.seed * 1_000_003 + iteration * 4096 + 2 * k + side,
                                    reward=REWARD, rewardParams={"shots": a.shots}))
                    sides.append(side)
            results = bridge.run(jobs)
            batch = collect(results)
            stats = learner.update(batch, std)
            if stats["logp_error"] > 1e-3:
                raise AssertionError(f"TypeScript and torch disagree on log-probabilities: {stats['logp_error']}")
            gd = float(np.mean([r["score"][s] - r["score"][1 - s] for r, s in zip(results, sides)]))
            goals = float(np.mean([r["score"][s] for r, s in zip(results, sides)]))
            iteration += 1
            games += len(jobs)
            cpu += sum(r["ms"] for r in results) / 1000
            row = {"iteration": iteration, "games": games, "std": round(std, 4), "trainGd": round(gd, 4), "trainGoals": round(goals, 4),
                   **{k: (round(v, 5) if isinstance(v, float) else v) for k, v in stats.items()}}
            write_json(out / "weights" / f"it-{iteration:03d}.json", to_json(net))
            if a.eval_every and iteration % a.eval_every == 0:
                # Exploration off, both sides, fixed development openings from the train split.
                calm = learner_spec(std, to_json(net))
                evals = bridge.run([job("3v3", BASELINE if side else calm, calm if side else BASELINE, seed, seconds=60)
                                    for seed in dev for side in (0, 1)])
                row["devGd"] = round(float(np.mean([r["score"][i % 2] - r["score"][1 - i % 2] for i, r in enumerate(evals)])), 4)
                games += len(evals)
                cpu += sum(r["ms"] for r in evals) / 1000
                row["games"] = games
            row["seconds"] = round(time.monotonic() - started, 1)
            row["cpuSeconds"] = round(cpu, 1)
            with log_file.open("a") as f:
                f.write(json.dumps(row) + "\n")
            torch.save({"net": net.state_dict(), "critic": critic.state_dict(), "opt": learner.opt.state_dict(),
                        "generator": learner.generator.get_state(), "iteration": iteration, "games": games, "cpu": cpu}, state_file)
            print(json.dumps(row), flush=True)


if __name__ == "__main__":
    main()
