"""PPO for the gaze choice, on team results in whole 3v3 minutes.

One shared actor picks what each player looks at four times a second. The
first policy prefers "ahead" everywhere, so its evaluation play is exactly
torso vision. The critic reads a training-only state from the true frame.

  research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/train_ppo.py --run r1 --iterations 30

Resumable: run again with the same --run and a larger --iterations.
"""
from __future__ import annotations

import argparse
import json
import time

import numpy as np

from common import ARTIFACTS, BASELINE, EXPERIMENT, OBS, OPTIONS, REWARD, Bridge, gaze_spec, job, seeds

import torch  # noqa: E402
from ppo import PPO, collect, from_json, mlp, to_json  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--iterations", type=int, default=30)
    ap.add_argument("--openings", type=int, default=24, help="training openings per iteration, each from both sides")
    ap.add_argument("--seed-offset", type=int, default=0, help="offset into the train split for this run")
    ap.add_argument("--hidden", type=int, default=32)
    ap.add_argument("--bias", type=float, default=1., help="initial logit for looking ahead")
    ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--entropy", type=float, default=.005)
    ap.add_argument("--gamma", type=float, default=.85, help="discount per second of match time")
    ap.add_argument("--lam", type=float, default=.9)
    ap.add_argument("--goal-only", action="store_true")
    ap.add_argument("--direct", type=float, default=.5, help="reward for a direct reception, for and against")
    ap.add_argument("--turnover", type=float, default=0.)
    ap.add_argument("--look", type=float, default=0., help="cost of each look away from straight ahead")
    ap.add_argument("--every", type=int, default=5)
    ap.add_argument("--unsafe", action="store_true", help="let a look lose the ball")
    ap.add_argument("--init", help="start from these actor weights")
    ap.add_argument("--env", default="3v3", choices=["3v3", "11v11"])
    ap.add_argument("--seconds", type=int, default=60, help="length of a training opening (11v11: first half only)")
    args = ap.parse_args()

    out = ARTIFACTS / args.run
    out.mkdir(parents=True, exist_ok=True)
    state_file, log_file = out / "state.pt", out / "training.jsonl"
    torch.manual_seed(6)
    actor = mlp([OBS, args.hidden, len(OPTIONS)], last_scale=.1)
    with torch.no_grad():
        actor[-1].bias[0] = args.bias
    if args.init:
        actor = from_json(json.loads(open(args.init).read()))
    full = args.env == "11v11"
    state_size = 9 + (44 if full else 12)
    # On the full pitch the learner is the possession side with its looks replaced. Familiar opponents alternate.
    rivals = [{"label": "intensity", "plan": "intensity"}, {"label": "possession", "plan": "possession"}] if full else [BASELINE]
    critic = mlp([state_size, 64, 1])
    learner = PPO(actor, critic, head="categorical", lr=args.lr, critic_lr=2e-3, gamma=args.gamma, lam=args.lam, hz=20,
                  entropy=args.entropy, central=True, epochs=4, minibatch=4096, seed=6)
    start, games, cpu = 0, 0, 0.
    if state_file.exists():
        saved = torch.load(state_file, weights_only=False)
        actor.load_state_dict(saved["actor"])
        critic.load_state_dict(saved["critic"])
        learner.opt.load_state_dict(saved["opt"])
        learner.generator.set_state(saved["generator"])
        start, games, cpu = saved["iteration"], saved["games"], saved["cpu"]
        print(f"resuming {args.run} at iteration {start}", flush=True)
    else:
        (out / "iter-000.json").write_text(json.dumps(to_json(actor)))
    params = {"direct": 0. if args.goal_only else args.direct, "turnover": args.turnover, "look": args.look}
    module = {"every": args.every, "safe": not args.unsafe}

    with Bridge() as bridge:
        for it in range(start, args.iterations):
            began = time.monotonic()
            spec = gaze_spec("learner", "possession" if full else None, net=to_json(actor), **module)
            jobs = [job(args.env, spec if side == 0 else rivals[k % len(rivals)], rivals[k % len(rivals)] if side == 0 else spec,
                        seed, seconds=args.seconds, collect=[side == 0, side == 1],
                        noise=100_000 * (args.seed_offset + 1) + 1000 * it + 2 * k + side, reward=REWARD, rewardParams=params)
                    for k, seed in enumerate(seeds(EXPERIMENT, "train", args.openings, args.seed_offset + args.openings * it))
                    for side in (0, 1)]
            results = bridge.run(jobs)
            batch = collect(results)
            stats = learner.update(batch)
            if stats["logp_error"] > 1e-4:
                raise AssertionError(f"TypeScript and torch disagree: {stats['logp_error']}")
            gd = np.mean([r["score"][i % 2] - r["score"][1 - i % 2] for i, r in enumerate(results)])
            direct = np.mean([r["metrics"][i % 2]["direct"] for i, r in enumerate(results)])
            against = np.mean([r["metrics"][1 - i % 2]["direct"] for i, r in enumerate(results)])
            picks = np.bincount(batch.act[:, 0].long().numpy(), minlength=len(OPTIONS)) / len(batch)
            games += len(jobs)
            cpu += sum(r["ms"] for r in results) / 1000
            row = {"iteration": it + 1, "games": games, "steps": stats["steps"], "gd": round(float(gd), 4),
                   "direct": round(float(direct), 4), "directAgainst": round(float(against), 4),
                   "reward": round(stats["reward"], 4), "kl": round(stats["kl"], 5), "explained": round(stats["explained"], 4),
                   "logp_error": stats["logp_error"], "picks": [round(float(p), 4) for p in picks],
                   "seconds": round(time.monotonic() - began, 1), "cpuSeconds": round(cpu, 1)}
            with log_file.open("a") as f:
                f.write(json.dumps(row) + "\n")
            (out / f"iter-{it + 1:03d}.json").write_text(json.dumps(to_json(actor)))
            torch.save({"actor": actor.state_dict(), "critic": critic.state_dict(), "opt": learner.opt.state_dict(),
                        "generator": learner.generator.get_state(), "iteration": it + 1, "games": games, "cpu": cpu,
                        "args": vars(args)}, state_file)
            print(f"it {it + 1}/{args.iterations} gd {gd:+.3f} direct {direct:.2f} vs {against:.2f} kl {stats['kl']:.4f} "
                  f"ev {stats['explained']:.3f} picks {' '.join(f'{p:.2f}' for p in picks)} {row['seconds']} s", flush=True)


if __name__ == "__main__":
    main()
