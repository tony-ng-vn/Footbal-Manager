"""Evolve the linear correction on paired goal difference against the baseline.

Every candidate in a generation meets the same opponents on the same fresh
training openings from both sides. The centre of every generation is kept in
logs/<name>.jsonl, so checkpoints are chosen later on selection seeds.
Resumable: run again with a larger --generations to continue.

  python train_es.py --name es1 --generations 40
"""
from __future__ import annotations

import argparse
import json
import shutil
import time

import numpy as np

from common import BASELINE, EXPERIMENT, HERE, KEYS, NAMES, OUT, SIZE, TRAIN, Bridge, linear, paired_jobs, seeds
from es import evolve

parser = argparse.ArgumentParser()
parser.add_argument("--name", required=True)
parser.add_argument("--generations", type=int, default=30)
parser.add_argument("--population", type=int, default=24)
parser.add_argument("--seeds", type=int, default=12, help="openings per generation; every candidate plays each from both sides")
parser.add_argument("--sigma", type=float, default=.5)
parser.add_argument("--lr", type=float, default=1.)
parser.add_argument("--decay", type=float, default=1.)
parser.add_argument("--start", default="", help="JSON file with a weight vector `w` to start from")
parser.add_argument("--opponents", default="", help="comma-separated spec files to add to the baseline as training opponents")
parser.add_argument("--seed", type=int, default=1)
parser.add_argument("--burst-penalty", type=float, default=0., help="goals subtracted per contact burst a game above the baseline's on the same games")
parser.add_argument("--burst-margin", type=float, default=0., help="bursts a game the candidate must stay below the baseline by before the penalty is zero")
parser.add_argument("--concentration-penalty", type=float, default=0., help="goals subtracted per unit share of games with concentrated contacts above the baseline's")
parser.add_argument("--only", default="", help="train only inputs of these kinds, e.g. `pass,carry`; the rest stay at their start")
args = parser.parse_args()

opponents = [BASELINE] + [json.loads(open(p).read()) for p in args.opponents.split(",") if p]
x0 = np.array(json.loads(open(args.start).read())["w"]) if args.start else np.zeros(SIZE)
x0 = np.concatenate([x0, np.zeros(SIZE - len(x0))])  # weights from rounds 1 to 3 have no turn inputs: those start at zero
penalised = args.burst_penalty > 0 or args.concentration_penalty > 0
kinds = [k for k in args.only.split(",") if k]
spread = np.array([1. if not kinds or n.split(":")[0] in kinds else 0. for n in NAMES])
side_log = HERE / "logs" / f"{args.name}.centre.jsonl"
(HERE / "logs").mkdir(exist_ok=True)

with Bridge() as bridge:
    def fitness(candidates, generation):
        seed_list = seeds(EXPERIMENT, "train", args.seeds, TRAIN[args.name] + args.seeds * generation)
        specs = [linear(x, f"c{i}") for i, x in enumerate(candidates)]
        if penalised:
            specs.append(BASELINE)  # the reference arm for the flags, on the same games
        jobs, index = paired_jobs("3v3", specs, opponents, seed_list, seconds=60)
        results = bridge.run(jobs)
        per = len(jobs) // len(specs)
        total, bursts, concentrated = np.zeros(len(specs)), np.zeros(len(specs)), np.zeros(len(specs))
        centre = {k: 0. for k in KEYS}
        for (c, side), r in zip(index, results):
            total[c] += r["score"][side] - r["score"][1 - side]
            bursts[c] += r["flags"][side]["contactBursts"]
            concentrated[c] += len(r["flags"][side]["concentrated"])
            if c == 0:
                for k in KEYS:
                    centre[k] += r["metrics"][side][k] / per
        gd, bursts, concentrated = total / per, bursts / per, concentrated / per
        score = gd.copy()
        if penalised:
            score -= args.burst_penalty * np.maximum(0, bursts - bursts[-1] + args.burst_margin)
            score -= args.concentration_penalty * np.maximum(0, concentrated - concentrated[-1])
        with side_log.open("a") as f:
            f.write(json.dumps({"generation": generation, "gd": gd[0], "games": len(jobs),
                                "cpuSeconds": round(sum(r["ms"] for r in results) / 1000, 1),
                                "seeds": [seed_list[0], seed_list[-1]], **{k: round(v, 3) for k, v in centre.items()},
                                "score": round(float(score[0]), 4), "bursts": round(float(bursts[0]), 3),
                                "concentrated": round(float(concentrated[0]), 3),
                                **({"baselineBursts": round(float(bursts[-1]), 3), "baselineConcentrated": round(float(concentrated[-1]), 3)}
                                   if penalised else {})}) + "\n")
        return score[:len(candidates)].tolist()

    started = time.monotonic()
    run = evolve(fitness, x0, out=OUT / args.name, generations=args.generations, population=args.population,
                 sigma=args.sigma, lr=args.lr, sigma_decay=args.decay, seed=args.seed, scale=spread,
                 log=lambda text: print(text, flush=True))
    print(f"{bridge.games} games, {bridge.cpu_seconds:.0f} cpu s, {time.monotonic() - started:.0f} s wall", flush=True)

shutil.copy(OUT / args.name / "training.jsonl", HERE / "logs" / f"{args.name}.training.jsonl")
final = run["x"]
(HERE / "logs" / f"{args.name}.final.json").write_text(json.dumps({"generation": run["generation"], "w": [round(float(v), 6) for v in final]}) + "\n")
print("final weights:")
for name, w in zip(NAMES, final):
    print(f"  {name:20s} {w:+.3f}")
