"""How a team looks: turns per player-minute, share of observations made on a
stale or missing ball, how fresh the other players are, and what the gaze
policy chose. Uses the module's trace mode on development seeds.

  python diag.py name=spec.json [name=spec.json ...] [--env 11v11 --seconds 300 --count 4 --opponent spec.json]
"""
from __future__ import annotations

import argparse
import copy
import json
import math

import numpy as np

from common import BASELINE, DEV_TRACE, EXPERIMENT, HERE, MODULE, OPTIONS, Bridge, job, seeds
from report import write_json


def traced(spec: dict) -> dict:
    """The same team with every observation recorded. A team without the gaze module gets one that looks ahead."""
    spec = copy.deepcopy(spec)
    for m in spec.get("modules", []):
        if m["module"] == MODULE:
            m.setdefault("params", {})["trace"] = True
            return spec
    if spec.get("attention") == "trackBall":
        del spec["attention"]
        fixed = 1
    else:
        fixed = 0
    spec.setdefault("modules", []).append({"hook": "attention", "module": MODULE, "params": {"fixed": fixed, "trace": True}})
    return spec


def measure(bridge, spec, opponent, seed_list, env="3v3", seconds=60):
    jobs = [job(env, traced(spec) if side == 0 else opponent, opponent if side == 0 else traced(spec), seed, seconds=seconds,
                collect=[side == 0, side == 1], explore=False) for seed in seed_list for side in (0, 1)]
    turns = stale = missing = ticks = 0
    mates, rivals, picks = 0., 0., np.zeros(len(OPTIONS))
    direct = gd = 0
    for i, r in enumerate(bridge.run(jobs)):
        s = r["steps"]
        obs, agents = np.asarray(s["obs"]), np.asarray(s["agent"])
        side = i % 2
        direct += r["metrics"][side]["direct"]
        gd += r["score"][side] - r["score"][1 - side]
        for a in np.unique(agents):
            rows = obs[agents == a]
            away = False
            for off in np.abs(rows[:, 0]):
                # A turn starts at 60 degrees from the torso and can count again after returning within 30.
                if not away and off >= math.radians(60):
                    away, turns = True, turns + 1
                elif away and off <= math.radians(30):
                    away = False
        stale += obs[:, 1].sum()
        missing += obs[:, 2].sum()
        mates += obs[:, 3].sum()
        rivals += obs[:, 4].sum()
        ticks += len(obs)
        picks += np.bincount(np.asarray(s["act"])[:, 0].astype(int), minlength=len(OPTIONS))
    minutes = ticks / 20 / 60
    return {"games": len(jobs), "playerMinutes": round(minutes, 1), "turnsPerPlayerMinute": round(turns / minutes, 3),
            "ballStale": round(stale / ticks, 4), "ballMissing": round(missing / ticks, 4),
            "ballStaleOrMissing": round((stale + missing) / ticks, 4),
            "matesFresh": round(mates / ticks, 4), "rivalsFresh": round(rivals / ticks, 4),
            "directPerGame": round(direct / len(jobs), 3), "gdPerGame": round(gd / len(jobs), 3),
            "held": {o: round(float(p), 4) for o, p in zip(OPTIONS, picks / ticks)}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("teams", nargs="+")
    ap.add_argument("--env", default="3v3")
    ap.add_argument("--seconds", type=int, default=60)
    ap.add_argument("--count", type=int, default=16)
    ap.add_argument("--opponent")
    ap.add_argument("--out")
    args = ap.parse_args()
    opponent = json.loads(open(args.opponent).read()) if args.opponent else \
        BASELINE if args.env == "3v3" else {"label": "intensity", "plan": "intensity"}
    seed_list = seeds(EXPERIMENT, "train", args.count, DEV_TRACE + (0 if args.env == "3v3" else 1000))
    out = {"env": args.env, "seconds": args.seconds, "seeds": [seed_list[0], seed_list[-1]], "opponent": opponent["label"], "teams": {}}
    with Bridge() as bridge:
        for item in args.teams:
            name, path = item.split("=")
            out["teams"][name] = measure(bridge, json.loads((HERE / path).read_text()), opponent, seed_list, args.env, args.seconds)
            print(name, json.dumps(out["teams"][name]), flush=True)
    if args.out:
        write_json(HERE / args.out, out)


if __name__ == "__main__":
    main()
