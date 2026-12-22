"""Lever probe for round 4: does pricing the turn remove the extra contact, and what does it cost?

Starts from the unconstrained weights and moves only the turn inputs. Every
candidate plays the baseline from both sides on the same training openings,
beside the baseline against itself for the reference flags.

  python probe_turn.py --count 24 --offset 100
"""
from __future__ import annotations

import argparse
import json

import numpy as np

from common import BASELINE, EXPERIMENT, HERE, SIZE, TRAIN, Bridge, linear, paired_table, seeds

parser = argparse.ArgumentParser()
parser.add_argument("--count", type=int, default=24)
parser.add_argument("--offset", type=int, default=100)
parser.add_argument("--start", default="logs/unconstrained.pick.json")
parser.add_argument("--shoot", default="0,-0.5,-1,-2,-3,-4", help="values of the shot turn weight to try")
parser.add_argument("--all", default="-1,-2", help="values to try on all three turn weights at once")
parser.add_argument("--tag", default="turn")
args = parser.parse_args()

start = np.array(json.loads((HERE / args.start).read_text())["w"])
start = np.concatenate([start, np.zeros(SIZE - len(start))])
names, vectors = [], []
for v in [float(t) for t in args.shoot.split(",") if t]:
    x = start.copy(); x[16] = v
    names.append(f"shoot turn {v:+g}"); vectors.append(x)
for v in [float(t) for t in args.all.split(",") if t]:
    x = start.copy(); x[16:] = v
    names.append(f"every turn {v:+g}"); vectors.append(x)
specs = [linear(x, n) for n, x in zip(names, vectors)] + [BASELINE]
seed_list = seeds(EXPERIMENT, "train", args.count, TRAIN["probe"] + args.offset)
with Bridge() as bridge:
    gd, metrics = paired_table(bridge, specs, [BASELINE], seed_list)
    games, cpu = bridge.games, bridge.cpu_seconds
reference = metrics[-1]
rows = []
for name, x, d, m in zip(names + ["baseline"], vectors + [None], gd, metrics):
    extra = m["burstsPerSeed"] - reference["burstsPerSeed"]
    row = {"name": name, "w": None if x is None else [round(float(v), 6) for v in x], "gd": round(float(d.mean()), 4),
           "se": round(float(d.std(ddof=1) / np.sqrt(len(d))), 4), "goals": round(m["goals"], 3), "shots": round(m["shots"], 3),
           "passes": round(m["passes"], 3), "bursts": round(m["bursts"], 3), "burstsDiff": round(float(extra.mean()), 3),
           "burstsDiffSe": round(float(extra.std(ddof=1) / np.sqrt(len(extra))), 3),
           "concentratedGames": int(round(m["concentrated"] * 2 * len(d)))}
    rows.append(row)
    print(f"{name:16s} gd {row['gd']:+.3f} ± {row['se']:.3f}  goals {row['goals']:.2f} shots {row['shots']:.2f} passes {row['passes']:.2f}  "
          f"bursts {row['bursts']:.2f} ({row['burstsDiff']:+.2f} ± {row['burstsDiffSe']:.2f})  concentrated {row['concentratedGames']}", flush=True)
(HERE / "logs" / f"probe-{args.tag}.json").write_text(json.dumps(
    {"seeds": [seed_list[0], seed_list[-1]], "games": games, "cpuSeconds": round(cpu, 1), "opponent": "baseline", "rows": rows}, indent=1) + "\n")
