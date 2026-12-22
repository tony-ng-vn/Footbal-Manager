"""Put checkpoints of one or more training runs on an Elo ladder.

Every checkpoint meets the baseline and the fixed two-number profiles on
selection openings from both sides (the shared `ladder` command in anchored
mode). Used twice: under artifacts/ to choose a checkpoint, and with
--publish to write the committed specs, ladder.config.json and ladder.json.

  python research/rl/experiments/05-offball-mappo/ladder.py --entries r1:0,10,20,30 --count 64 --offset 1000 --name r1
  python research/rl/experiments/05-offball-mappo/ladder.py --entries r1:0,20,40 r2:20,40 --final r2:40 --publish --count 160 --offset 2000
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from common import ARTIFACTS, BASELINE, EXPERIMENT, HERE, spec, write_json
from report import cli

# Fixed opponents on the ladder: two-number profiles from this folder's own search, none from the held-out panel.
FIXED = [("high-screen", "Two-number: high screen (7 m, 0.25)", {"range": 7., "depth": .25}),
         ("deep-screen", "Two-number: deep screen (7 m, 0.65)", {"range": 7., "depth": .65}),
         ("long-range", "Two-number: long passes (10.5 m, 0.42)", {"range": 10.5, "depth": .42})]


def load_run(run: str):
    config = json.loads((ARTIFACTS / run / "config.json").read_text())
    return config


def checkpoint(run: str, iteration: int, label: str):
    config = load_run(run)
    net = json.loads((ARTIFACTS / run / "weights" / f"it-{iteration:03d}.json").read_text())
    profile = None
    if config.get("profile"):
        r, d = config["profile"].split(":")
        profile = {"range": float(r), "depth": float(d)}
    return spec(label, net, std=config.get("std", .4), bound=config["bound"], hold=config["hold"], profile=profile)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--entries", nargs="+", required=True, help="run:it,it,it for each run, in the order they were trained")
    p.add_argument("--final", default=None, help="run:iteration marked as the frozen policy")
    p.add_argument("--best-profile", default=None, help="range:depth of the best two-number profile, added as a fixed opponent")
    p.add_argument("--count", type=int, default=64)
    p.add_argument("--offset", type=int, default=1000)
    p.add_argument("--name", default="select")
    p.add_argument("--mode", default="anchored")
    p.add_argument("--publish", action="store_true")
    p.add_argument("--games-per-iteration", type=int, default=192)
    a = p.parse_args()
    out = HERE if a.publish else ARTIFACTS / "ladders" / a.name
    specs = out / "specs"
    write_json(specs / "baseline.json", BASELINE)
    entries = [{"id": "baseline", "label": "Hand-written", "kind": "baseline", "step": 0, "spec": "specs/baseline.json"}]
    fixed = list(FIXED)
    if a.best_profile:
        r, d = a.best_profile.split(":")
        fixed = [f for f in fixed if f[2] != {"range": float(r), "depth": float(d)}]
        fixed.insert(0, ("best-profile", f"Best two-number profile ({float(r):g} m, {float(d):g})", {"range": float(r), "depth": float(d)}))
    for name, label, profile in fixed:
        write_json(specs / f"{name}.json", {"label": name, "profile": profile})
        entries.append({"id": name, "label": label, "kind": "opponent", "step": 0, "spec": f"specs/{name}.json"})
    step = 0
    for group in a.entries:
        run, its = group.split(":")
        its = [int(i) for i in its.split(",")]
        start = step
        for it in its:
            if it == 0 and start:
                continue  # a later run starts from an earlier checkpoint already listed
            final = a.final == f"{run}:{it}"
            name = "final" if final else f"{run}-it{it:03d}"
            # The frozen spec keeps its scoreboard label. The label does not change the match.
            write_json(specs / f"{name}.json", checkpoint(run, it, "Learned movement" if final else name))
            step = start + it * a.games_per_iteration
            entries.append({"id": name, "label": ("Frozen policy" if final else f"{run} update {it}"),
                            "kind": "final" if final else "checkpoint", "step": step, "spec": f"specs/{name}.json"})
    config = {"experiment": EXPERIMENT, "title": "Off-ball positions: checkpoints against the hand-written team and two-number profiles",
              "env": "3v3", "xLabel": "Training games", "mode": a.mode, "seconds": 60, "entries": entries,
              "seeds": {"experiment": EXPERIMENT, "split": "selection", "count": a.count, "offset": a.offset}}
    write_json(out / "ladder.config.json", config)
    cli("ladder", "--config", out / "ladder.config.json", "--out", out / "ladder.json")
    ladder = json.loads((out / "ladder.json").read_text())
    for e in ladder["entries"]:
        gd = (e["gf"] - e["ga"]) / max(1, e["games"])
        print(f"{e['id']:>16} step {e['step']:>6} elo {e['elo']:7.1f} [{e['lo']:7.1f}, {e['hi']:7.1f}] gd/game {gd:+.3f} "
              f"W{e['wins']} D{e['draws']} L{e['losses']}", flush=True)


if __name__ == "__main__":
    main()
