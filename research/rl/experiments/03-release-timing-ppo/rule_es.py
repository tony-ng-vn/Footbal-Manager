"""Low-dimensional control: evolution on a three-threshold waiting rule.

Wait while the passing lane is tighter than `lane`, the nearest sighted
opponent needs more than `arrival` seconds to reach the ball and the player
has waited less than `wait` seconds. The centre starts at "never wait".

  OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 RL_WORKERS=1 research/intelligence/.venv/bin/python \
      research/rl/experiments/03-release-timing-ppo/rule_es.py --out artifacts/rl/03-release-timing-ppo/rule-es --generations 10
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, paired_fitness, seeds  # noqa: E402
from es import evolve  # noqa: E402

EXPERIMENT = "03-release-timing-ppo"
REL = str(HERE.relative_to(REPO))
OPPONENTS = [{"label": "baseline"}, {"label": "tight", "profile": {"range": 6.2, "depth": .55}},
             {"label": "wide", "profile": {"range": 9.4, "depth": .33}}]


def rule_spec(x, label: str, defer: str, kicks: list[str]) -> dict:
    rule = {"lane": round(float(x[0]), 4), "arrival": round(float(x[1]), 4), "wait": round(float(x[2]), 4), "defer": defer}
    return {"label": label, "modules": [{"hook": "release", "module": f"{REL}/release.ts",
                                         "params": {"rule": rule, "kicks": kicks, "maxWait": 1}}]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", required=True)
    p.add_argument("--generations", type=int, default=10)
    p.add_argument("--population", type=int, default=8)
    p.add_argument("--seeds", type=int, default=6)
    p.add_argument("--offset", type=int, default=20_000_000)
    p.add_argument("--defer", default="reconsider")
    p.add_argument("--kicks", default="pass")
    p.add_argument("--x0", default="0,0.5,0.3")
    a = p.parse_args()
    kicks = a.kicks.split(",")
    with Bridge() as bridge:
        def fitness(candidates, generation):
            specs = [rule_spec(x, f"rule-{i}", a.defer, kicks) for i, x in enumerate(candidates)]
            return paired_fitness(bridge, "3v3", specs, OPPONENTS, seeds(EXPERIMENT, "train", a.seeds, a.offset + a.seeds * generation),
                                  seconds=60)

        run = evolve(fitness, [float(v) for v in a.x0.split(",")], out=a.out, generations=a.generations, population=a.population,
                     sigma=1., scale=[.25, .4, .15], bounds=([0., 0., .05], [1., 3., 1.]), seed=1)
        out = Path(a.out) / "specs"
        out.mkdir(exist_ok=True)
        centres = [row["x"] for row in run["history"]] + [run["x"].tolist()]
        for g, x in enumerate(centres):
            (out / f"gen-{g:03d}.json").write_text(json.dumps(rule_spec(x, f"rule-{g:03d}", a.defer, kicks)))
        print("games", bridge.games, "cpu", round(bridge.cpu_seconds, 1), flush=True)


if __name__ == "__main__":
    main()
