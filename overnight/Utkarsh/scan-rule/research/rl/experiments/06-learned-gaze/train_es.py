"""Evolution-strategy control: a small rule for where to look.

The rule is a table of preferences (6 kinds of action x 7 things to look at)
plus 7 urgency rates that grow with the time since each was last looked at.
It starts as "always ahead", which is torso vision. Fitness is the same team
result the PPO reward sums: goal difference plus weighted direct receptions,
for and against, on common openings from both sides against the baseline.

  python train_es.py --run es1 --generations 12
"""
from __future__ import annotations

import argparse

import numpy as np

from common import ARTIFACTS, BASELINE, EXPERIMENT, OPTIONS, Bridge, gaze_spec, seeds
from bridge import paired_fitness
from es import evolve


def start() -> np.ndarray:
    x = np.zeros(7 * len(OPTIONS))
    x[np.arange(6) * len(OPTIONS)] = 1.  # prefer "ahead" for every action
    return x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--generations", type=int, default=12)
    ap.add_argument("--population", type=int, default=8)
    ap.add_argument("--openings", type=int, default=6)
    ap.add_argument("--sigma", type=float, default=.6)
    ap.add_argument("--direct", type=float, default=.5)
    ap.add_argument("--seed-offset", type=int, default=2_000_000)
    args = ap.parse_args()

    def score(result, side):
        mine, theirs = result["metrics"][side], result["metrics"][1 - side]
        return result["score"][side] - result["score"][1 - side] + args.direct * (mine["direct"] - theirs["direct"])

    with Bridge() as bridge:
        def fitness(candidates, generation):
            specs = [gaze_spec(f"rule-{i}", rule=[round(float(v), 5) for v in x]) for i, x in enumerate(candidates)]
            return paired_fitness(bridge, "3v3", specs, [BASELINE],
                                  seeds(EXPERIMENT, "train", args.openings, args.seed_offset + args.openings * generation),
                                  score=score, seconds=60)

        run = evolve(fitness, start(), out=ARTIFACTS / args.run, generations=args.generations, population=args.population,
                     sigma=args.sigma, lr=1., seed=6)
        print("games", bridge.games, "cpu seconds", round(bridge.cpu_seconds, 1), flush=True)
    print("final", np.round(run["x"], 3).tolist())


if __name__ == "__main__":
    main()
