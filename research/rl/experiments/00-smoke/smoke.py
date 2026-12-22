"""End-to-end check of the shared RL tools. A sample, not a result.

1. A few generations of evolution strategies on the two numbers of the 3v3
   support profile (preferred passing range and cover depth).
2. A ladder of the generations and a paired validation against held-out
   opponents, written as ladder.json and results.json.
3. Two PPO updates on the example `release` module, checking that the
   TypeScript and torch policies agree on every recorded log-probability.

Run from the repository root (about three minutes with two workers):
  research/intelligence/.venv/bin/python research/rl/experiments/00-smoke/smoke.py
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, paired_fitness, seeds  # noqa: E402
from es import evolve  # noqa: E402
from report import cli, headline_from_paired, panels_from_paired, simulations, write_json  # noqa: E402

EXPERIMENT = "00-smoke"
OUT = REPO / "artifacts/rl/00-smoke"
REL = HERE.relative_to(REPO)
BASELINE = {"label": "baseline"}
GENERATIONS, POPULATION = 4, 6


def profile(x, label):
    return {"label": label, "profile": {"range": round(float(x[0]), 4), "depth": round(float(x[1]), 4)}}


def main():
    started = time.monotonic()
    with Bridge() as bridge:
        # 1. Evolution on common seeds. Each generation uses fresh training openings.
        def fitness(candidates, generation):
            specs = [profile(x, f"candidate-{i}") for i, x in enumerate(candidates)]
            return paired_fitness(bridge, "3v3", specs, [BASELINE], seeds(EXPERIMENT, "train", 6, 6 * generation), seconds=60)

        run = evolve(fitness, [7., .42], out=OUT / "es", generations=GENERATIONS, population=POPULATION, sigma=1.,
                     scale=[1.2, .1], bounds=([4., .05], [12., .95]), seed=1)
        centres = [row["x"] for row in run["history"]] + [run["x"].tolist()]

        # 3. PPO plumbing on the example release module.
        import torch
        from ppo import PPO, collect, mlp, to_json
        torch.manual_seed(1)
        actor, critic = mlp([4, 8, 2], last_scale=.1), mlp([4, 8, 1])
        learner = PPO(actor, critic, head="categorical", lr=3e-3, hz=20, gamma=.98, seed=1)
        checks = []
        for it in range(2):
            spec = {"label": "gate", "modules": [{"hook": "release", "module": f"{REL}/gate.ts", "params": {"net": to_json(actor)}}]}
            jobs = [job("3v3", spec if side == 0 else BASELINE, BASELINE if side == 0 else spec, seed, seconds=60,
                        collect=[side == 0, side == 1], noise=1000 * it + k, reward=f"{REL}/reward.ts")
                    for k, seed in enumerate(seeds(EXPERIMENT, "train", 8, 1000 + 8 * it)) for side in (0, 1)]
            stats = learner.update(collect(bridge.run(jobs)))
            if stats["logp_error"] > 1e-4:
                raise AssertionError(f"TypeScript and torch disagree on log-probabilities: {stats['logp_error']}")
            checks.append({k: round(v, 6) if isinstance(v, float) else v for k, v in stats.items()})
            print("ppo", it, checks[-1], flush=True)
        training_games, training_cpu = bridge.games, bridge.cpu_seconds

    # 2. Specs, ladder and paired validation through the shared CLI.
    specs = HERE / "specs"
    write_json(specs / "baseline.json", BASELINE)
    write_json(specs / "compact.json", {"label": "compact", "profile": {"range": 5.5, "depth": .64}})
    entries = [{"id": "baseline", "label": "Hand-written", "kind": "baseline", "step": 0, "spec": "specs/baseline.json"},
               {"id": "compact", "label": "Compact opponent", "kind": "opponent", "step": 0, "spec": "specs/compact.json"}]
    for g, x in enumerate(centres[1:], 1):
        last = g == len(centres) - 1
        name = "final" if last else f"gen-{g}"
        write_json(specs / f"{name}.json", profile(x, name))
        entries.append({"id": name, "label": "Final" if last else f"Generation {g}", "kind": "final" if last else "checkpoint",
                        "step": g, "spec": f"specs/{name}.json"})
    write_json(HERE / "ladder.config.json", {
        "experiment": EXPERIMENT, "title": "Sample ladder: support profile by evolution", "env": "3v3", "sample": True,
        "xLabel": "Generation", "seconds": 60, "entries": entries,
        "seeds": {"experiment": EXPERIMENT, "split": "selection", "count": 6}})
    cli("ladder", "--config", HERE / "ladder.config.json", "--out", HERE / "ladder.json")
    cli("paired", "--candidate", specs / "final.json", "--baseline", specs / "baseline.json", "--opponents", "heldout",
        "--experiment", EXPERIMENT, "--split", "validation", "--count", 8, "--head-to-head", "--out", OUT / "validation.json")
    paired = json.loads((OUT / "validation.json").read_text())
    ladder = json.loads((HERE / "ladder.json").read_text())

    games = training_games + ladder["games"] + paired["games"]
    cpu = training_cpu + paired["cpuSeconds"] + ladder["games"] * (paired["cpuSeconds"] / paired["games"])
    write_json(HERE / "results.json", {
        "experiment": EXPERIMENT, "branch": "utkarsh/rl-foundation", "sample": True,
        "title": "Sample: tune the 3v3 support profile",
        "question": "Does the whole loop run: train, checkpoint, ladder, paired validation, report?",
        "headline": headline_from_paired(paired),
        "simulations": simulations(games, 60, 6, cpu),
        "panels": panels_from_paired(paired),
        "headToHead": {k: paired["headToHead"][k] for k in ("games", "wins", "draws", "losses")},
        "iterations": [{"n": 1, "expected": "The loop runs end to end and the two policies agree on log-probabilities.",
                        "observed": f"{GENERATIONS} generations, {len(checks)} PPO updates, largest log-probability "
                                    f"disagreement {max(c['logp_error'] for c in checks):.1e}.",
                        "change": "None. This is a plumbing sample with far too few games to mean anything."}],
        "ppo": checks,
    })
    write_json(HERE / "media.json", {
        "experiment": EXPERIMENT, "sample": True, "ladder": "ladder.json",
        "clips": [{"id": "sample-compare", "kind": "compare", "env": "3v3", "seed": seeds(EXPERIMENT, "demo", 1)[0], "from": 0, "to": 20,
                   "left": {"label": "Hand-written", "home": "specs/baseline.json", "away": "specs/baseline.json"},
                   "right": {"label": "Evolved profile", "home": "specs/final.json", "away": "specs/baseline.json"},
                   "caption": "Sample clip: the same opening with the default and the evolved support profile."}]})
    print(f"done in {time.monotonic() - started:.0f} s, {games} games", flush=True)


if __name__ == "__main__":
    main()
