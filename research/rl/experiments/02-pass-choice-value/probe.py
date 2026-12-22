"""Before training: can the option ranking move the result at all?

Each of the 16 weights is pushed up and down by one unit of option score,
one at a time, and the team meets the baseline on common openings from both
sides. A flat response everywhere would mean the ranking is not the lever.

  research/intelligence/.venv/bin/python research/rl/experiments/02-pass-choice-value/probe.py
"""
from __future__ import annotations

import json
import sys
import time

import numpy as np

from common import BASELINE, EXPERIMENT, HERE, NAMES, SIZE, TRAIN, Bridge, linear, paired_table, seeds

COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 32
STEP = float(sys.argv[2]) if len(sys.argv) > 2 else 1.


def main():
    started = time.monotonic()
    seed_list = seeds(EXPERIMENT, "train", COUNT, TRAIN["probe"])
    specs, labels = [linear(np.zeros(SIZE), "zero")], ["zero"]
    for i in range(SIZE):
        for s in (1, -1):
            w = np.zeros(SIZE)
            w[i] = s * STEP
            labels.append(f"{NAMES[i]} {'+' if s > 0 else '-'}{STEP:g}")
            specs.append(linear(w, labels[-1]))
    rng = np.random.default_rng(2)
    for k in range(4):
        labels.append(f"random {k}")
        specs.append(linear(rng.standard_normal(SIZE) * 2, labels[-1]))
    with Bridge() as bridge:
        gd, metrics = paired_table(bridge, specs, [BASELINE], seed_list)
        games, cpu = bridge.games, bridge.cpu_seconds
    rows = []
    for label, d, m in zip(labels, gd, metrics):
        rows.append({"label": label, "gd": round(float(d.mean()), 4), "se": round(float(d.std(ddof=1) / np.sqrt(len(d))), 4),
                     **{k: round(v, 3) for k, v in m.items()}})
        print(f"{label:28s} gd {rows[-1]['gd']:+.3f} ± {rows[-1]['se']:.3f}  goals {m['goals']:.2f} conceded {m['conceded']:.2f} "
              f"shots {m['shots']:.2f} passes {m['passes']:.2f} direct {m['direct']:.2f} turnovers {m['turnovers']:.2f} "
              f"carries {m['carries']:.2f}", flush=True)
    out = {"seeds": [seed_list[0], seed_list[-1]], "step": STEP, "games": games, "cpuSeconds": round(cpu, 1), "rows": rows}
    (HERE / "logs").mkdir(exist_ok=True)
    (HERE / "logs" / f"probe-{COUNT}-{STEP:g}.json").write_text(json.dumps(out, indent=1) + "\n")
    print(f"{games} games in {time.monotonic() - started:.0f} s")


if __name__ == "__main__":
    main()
