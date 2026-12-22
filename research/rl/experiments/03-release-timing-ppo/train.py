"""PPO for the release decision over whole one-minute 3v3 games.

One shared policy for the three teammates. The first policy is biased to
`go`, so its greedy version is the hand-written game. Every iteration plays
fresh training openings from both sides, updates once and saves a resumable
state. Checkpoints are TeamSpec files that the ladder and `paired` can load.

  py=research/intelligence/.venv/bin/python
  OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 RL_WORKERS=1 "$py" research/rl/experiments/03-release-timing-ppo/train.py \
      --out artifacts/rl/03-release-timing-ppo/ppo-r1 --iters 40
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, seeds  # noqa: E402
from ppo import PPO, collect, from_json, mlp, to_json  # noqa: E402

EXPERIMENT = "03-release-timing-ppo"
REL = str(HERE.relative_to(REPO))
OBS = 39
BASELINE = {"label": "baseline"}
# Training opponents. None of them is in the held-out panel of core/plans.ts.
PANEL = {
    "baseline": BASELINE,
    "tight": {"label": "tight", "profile": {"range": 6.2, "depth": .55}},
    "wide": {"label": "wide", "profile": {"range": 9.4, "depth": .33}},
}


def spec(net: dict, kicks: list[str], max_wait: float, label: str) -> dict:
    return {"label": label, "modules": [{"hook": "release", "module": f"{REL}/release.ts",
                                         "params": {"net": net, "kicks": kicks, "maxWait": max_wait}}]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", required=True)
    p.add_argument("--iters", type=int, default=40)
    p.add_argument("--seeds", type=int, default=48, help="openings per iteration, each played from both sides")
    p.add_argument("--offset", type=int, default=0, help="first training seed offset of this run")
    p.add_argument("--opponents", default="baseline,tight,wide,self")
    p.add_argument("--actions", type=int, default=3)
    p.add_argument("--kicks", default="pass,shoot,carry")
    p.add_argument("--max-wait", type=float, default=1.)
    p.add_argument("--bias", type=float, default=3., help="initial logit advantage of go")
    p.add_argument("--hidden", type=int, default=32)
    p.add_argument("--lr", type=float, default=1e-3)
    p.add_argument("--gamma", type=float, default=.9, help="discount per second of match time")
    p.add_argument("--entropy", type=float, default=0.)
    p.add_argument("--init", help="a TeamSpec to start the actor from")
    p.add_argument("--every", type=int, default=2, help="save a checkpoint spec every N iterations")
    p.add_argument("--seed", type=int, default=1)
    a = p.parse_args()

    out = Path(a.out)
    (out / "specs").mkdir(parents=True, exist_ok=True)
    kicks = a.kicks.split(",")
    torch.manual_seed(a.seed)
    if a.init:
        actor = from_json(json.loads(Path(a.init).read_text())["modules"][0]["params"]["net"])
    else:
        actor = mlp([OBS, a.hidden, a.actions], last_scale=.1)
        with torch.no_grad():
            actor[-1].bias[0] = a.bias
    critic = mlp([OBS, a.hidden, 1])
    learner = PPO(actor, critic, head="categorical", lr=a.lr, critic_lr=3e-3, gamma=a.gamma, lam=.9, hz=20, epochs=4,
                  minibatch=1024, entropy=a.entropy, seed=a.seed)
    state_file, log_file = out / "state.pt", out / "training.jsonl"
    start = 0
    if state_file.exists():
        state = torch.load(state_file, weights_only=False)
        actor.load_state_dict(state["actor"]); critic.load_state_dict(state["critic"]); learner.opt.load_state_dict(state["opt"])
        learner.generator.set_state(state["generator"])
        start = state["iteration"]
        print(f"resuming {out} at iteration {start}", flush=True)
    else:
        (out / "specs" / "iter-000.json").write_text(json.dumps(spec(to_json(actor), kicks, a.max_wait, "ppo-000")))
        (out / "config.json").write_text(json.dumps(vars(a), indent=1))
    names = a.opponents.split(",")

    with Bridge() as bridge:
        for it in range(start, a.iters):
            began = time.monotonic()
            me = spec(to_json(actor), kicks, a.max_wait, "learner")
            jobs = []
            for k, seed in enumerate(seeds(EXPERIMENT, "train", a.seeds, a.offset + it * a.seeds)):
                name = names[(it * a.seeds + k) % len(names)]
                opponent = me if name == "self" else PANEL[name]
                for side in (0, 1):
                    jobs.append(job("3v3", opponent if side else me, me if side else opponent, seed, seconds=60,
                                    collect=[side == 0, side == 1], noise=1_000_003 * a.seed + 2 * (it * a.seeds + k) + side,
                                    reward=f"{REL}/reward.ts", rewardParams={"gamma": a.gamma}))
            results = bridge.run(jobs)
            batch = collect(results)
            stats = learner.update(batch)
            if stats["logp_error"] > 1e-4:
                raise AssertionError(f"TypeScript and torch disagree on log-probabilities: {stats['logp_error']}")
            gd = float(np.mean([r["score"][i % 2] - r["score"][1 - i % 2] for i, r in enumerate(results)]))
            act = batch.act[:, 0]
            row = {"iteration": it + 1, "games": len(jobs), "steps": len(batch), "gd": round(gd, 4),
                   "reward": round(stats["reward"], 4), "defer": round(float((act != 0).float().mean()), 4),
                   "reconsider": round(float((act == 2).float().mean()), 4), "kl": round(stats["kl"], 5),
                   "explained": round(stats["explained"], 4), "value_loss": round(stats["value_loss"], 5),
                   "cpu": round(sum(r["ms"] for r in results) / 1000, 1), "seconds": round(time.monotonic() - began, 1)}
            with log_file.open("a") as f:
                f.write(json.dumps(row) + "\n")
            partial = state_file.with_suffix(".tmp")
            torch.save({"actor": actor.state_dict(), "critic": critic.state_dict(), "opt": learner.opt.state_dict(),
                        "generator": learner.generator.get_state(), "iteration": it + 1}, partial)
            partial.replace(state_file)
            if (it + 1) % a.every == 0 or it + 1 == a.iters:
                (out / "specs" / f"iter-{it + 1:03d}.json").write_text(json.dumps(spec(to_json(actor), kicks, a.max_wait, f"ppo-{it + 1:03d}")))
            print(json.dumps(row), flush=True)


if __name__ == "__main__":
    main()
