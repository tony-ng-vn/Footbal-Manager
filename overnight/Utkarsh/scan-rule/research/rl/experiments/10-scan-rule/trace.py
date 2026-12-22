"""What a team looks at and what its passers know, measured on development openings.

Each named team plays the listed opponents from both sides with `trace.ts`
appended to its modules. The trace changes no decision.

  python trace.py looks=specs/looks.json rule=specs/rule.json [--count 6 --seconds 300 --offset 45000000 --out results/trace.json]
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import os
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, seeds  # noqa: E402
from report import write_json  # noqa: E402

REL = str(HERE.relative_to(REPO))
TRACE = f"{REL}/trace.ts"
GAZE = "research/rl/experiments/06-learned-gaze/gaze.ts"
ACTIONS = ["scan", "chase", "receive", "carry", "pass", "shoot", "support", "cover", "press", "hold"]
RULE_LOOKS = ["ahead", "ball", "staleMate", "staleOpponent", "nearOpponent", "left", "right"]
LOOKS = ["none", "ball", "away"]


def traced(spec: dict) -> dict:
    spec = copy.deepcopy(spec)
    modules = spec.setdefault("modules", [])
    for m in modules:
        if m["module"] == GAZE:
            m.setdefault("params", {})["trace"] = True
    modules.append({"hook": ["attention", "value"], "module": TRACE})
    return spec


def measure(bridge, spec, opponents, seed_list, env, seconds):
    jobs, sides = [], []
    for opponent in opponents:
        for seed in seed_list:
            for side in (0, 1):
                us = traced(spec)
                jobs.append(job(env, us if side == 0 else opponent, opponent if side == 0 else us, seed, seconds=seconds,
                                collect=[side == 0, side == 1], explore=False, events=True))
                sides.append(side)
    n = defaultdict(float)
    by_action = np.zeros((len(ACTIONS), len(LOOKS)))
    rule_looks = np.zeros(len(RULE_LOOKS))
    choices, passes = [], []
    games = []
    bursts = defaultdict(float)
    for r, side in zip(bridge.run(jobs), sides):
        s = r["steps"]
        tags = np.asarray(s["tag"])
        mine = tags == TRACE
        obs = np.asarray([o for o, keep in zip(s["obs"], mine) if keep], dtype=float)
        agents = np.asarray(s["agent"])[mine]
        ticks = np.asarray(s["tick"])[mine]
        if (~mine).any():
            acts = np.asarray([a[0] for a, keep in zip(s["act"], mine) if not keep], dtype=int)
            rule_looks += np.bincount(acts, minlength=len(RULE_LOOKS))
        m = r["metrics"][side]
        games.append({"seed": r["seed"], "side": side, "opponent": r["labels"][1 - side], "score": r["score"],
                      "direct": m["direct"], "passes": m["passes"], "shots": m["shots"], "possession": m["possession"]})
        for key in ("direct", "passes", "shots", "possession", "completed", "turnovers"):
            n[key] += m[key]
        n["gd"] += r["score"][side] - r["score"][1 - side]
        n["bursts"] += r["flags"][side]["contactBursts"]
        live = (obs[:, 18] == 0) & (obs[:, 19] == 0)  # open play, outfield players
        o = obs[live]
        # The second situations: a covering or pressing defender, and the keeper.
        for name, rows in (("defending", o[(o[:, 0] == 7) | (o[:, 0] == 8)]), ("keeper", obs[(obs[:, 18] == 0) & (obs[:, 19] == 1)])):
            n[name + "Ticks"] += len(rows)
            n[name + "BallSeen"] += (rows[:, 4] == 0).sum()
            n[name + "BallUnknown"] += (rows[:, 4] == 2).sum()
            n[name + "RivalsRecent"] += rows[:, 11].sum()
            n[name + "RivalsNow"] += rows[:, 12].sum()
            n[name + "MatesRecent"] += rows[:, 7].sum()
        n["ticks"] += len(o)
        np.add.at(by_action, (o[:, 0].astype(int), o[:, 1].astype(int)), 1)
        n["awayAngle"] += o[o[:, 1] == 2, 2].sum()
        n["awayTicks"] += (o[:, 1] == 2).sum()
        n["ballSeen"] += (o[:, 4] == 0).sum()
        n["ballRemembered"] += (o[:, 4] == 1).sum()
        n["ballUnknown"] += (o[:, 4] == 2).sum()
        n["ballOutOfCone"] += ((o[:, 4] < 2) & (o[:, 5] == 0)).sum()
        for k, name in enumerate(["matesKnown", "matesRecent", "matesNow", "mateAge", "rivalsKnown", "rivalsRecent", "rivalsNow", "rivalAge"]):
            n[name] += o[:, 6 + k].sum()
        # A turn starts at 60 degrees from the torso and can count again after returning within 30.
        for a in np.unique(agents):
            away = False
            for off in np.abs(obs[agents == a, 3]):
                if not away and off >= math.radians(60):
                    away, n["turns"] = True, n["turns"] + 1
                elif away and off <= math.radians(30):
                    away = False
        n["allTicks"] += len(obs)
        # Contact bursts as core/metrics.ts counts them: the fourth contact inside 0.1 s starts one.
        # Where on the pitch, who is in it and what this team's players were doing.
        recent = []
        sign = 1 if side == 0 else -1  # openings end before the change of ends
        for e in r["events"]:
            if e["kind"] == "restart":
                recent = []
            if e["kind"] not in ("strike", "touch"):
                continue
            while recent and e["time"] - recent[0]["time"] > .1 + 1e-8:
                recent.pop(0)
            recent.append(e)
            if len(recent) != 4 or all(c["team"] != side for c in recent):
                continue
            bursts["count"] += 1
            mixed = any(c["team"] != side for c in recent)
            bursts["mixed" if mixed else "ownOnly"] += 1
            x = sign * e["position"]["x"] / 52.5
            bursts["ownThird" if x < -1 / 3 else "finalThird" if x > 1 / 3 else "middleThird"] += 1
            mine = [c.get("action") for c in recent if c["team"] == side]
            for a in ("press", "chase", "receive", "carry", "pass", "shoot"):
                if a in mine:
                    bursts["with:" + a] += 1
                    break
            else:
                bursts["with:other"] += 1
        bursts["possessionMinutes"] += m["possession"] * r["seconds"] / 60
        # Kick choices in open play, and the choice in effect at each pass strike.
        chose = live & (obs[:, 14] == 1)
        for row in obs[chose]:
            choices.append(row[[15, 16, 6, 7, 9, 10, 11, 13]])
        last = defaultdict(list)
        for i in np.flatnonzero(obs[:, 14] == 1):
            last[agents[i]].append((ticks[i], i))
        for e in r["events"]:
            if e["kind"] != "strike" or e.get("action") != "pass" or e["team"] != side:
                continue
            tick = math.floor(e["time"] * 20 + 1e-6)
            before = [i for t, i in last.get(e["player"], []) if t <= tick]
            if before and obs[before[-1], 18] == 0:
                passes.append(obs[before[-1], [15, 16, 6, 7, 9, 10, 11, 13]])
    t = n["ticks"]
    minutes = n["allTicks"] / 20 / 60
    g = len(jobs)

    def summary(rows):
        rows = np.asarray(rows)
        if not len(rows):
            return {"count": 0}
        known, rivals = np.maximum(rows[:, 2], 1), np.maximum(rows[:, 5], 1)
        return {"count": len(rows), "perGame": round(len(rows) / g, 2),
                "passOptions": round(rows[:, 0].mean(), 3), "noPassOption": round((rows[:, 0] == 0).mean(), 4),
                "allOptions": round(rows[:, 1].mean(), 2),
                "matesKnown": round(rows[:, 2].mean(), 3), "matesRecent": round(rows[:, 3].mean(), 3),
                "mateAge": round((rows[:, 4] / known).mean(), 3),
                "matesForgotten": round(10 - rows[:, 2].mean(), 3),
                "rivalsKnown": round(rows[:, 5].mean(), 3), "rivalsRecent": round(rows[:, 6].mean(), 3),
                "rivalAge": round((rows[:, 7] / rivals).mean(), 3)}

    share = by_action / t
    return {
        "games": g, "playerMinutes": round(minutes, 1),
        "perGame": {k: round(n[k] / g, 3) for k in ("direct", "passes", "completed", "shots", "gd", "turnovers", "possession", "bursts")},
        "actionShare": {a: round(float(share[i].sum()), 4) for i, a in enumerate(ACTIONS)},
        "lookShare": {look: round(float(share[:, k].sum()), 4) for k, look in enumerate(LOOKS)},
        "lookByAction": {a: {look: round(float(share[i, k]), 4) for k, look in enumerate(LOOKS)} for i, a in enumerate(ACTIONS)
                         if share[i].sum() > 0},
        "ruleLooks": {name: round(float(v), 4) for name, v in zip(RULE_LOOKS, rule_looks / max(1, rule_looks.sum()))}
        if rule_looks.sum() else None,
        "awayDegrees": round(math.degrees(n["awayAngle"] / max(1, n["awayTicks"])), 1),
        "turnsPerPlayerMinute": round(n["turns"] / minutes, 2),
        "ball": {"seen": round(n["ballSeen"] / t, 4), "remembered": round(n["ballRemembered"] / t, 4),
                 "unknown": round(n["ballUnknown"] / t, 4), "outOfCone": round(n["ballOutOfCone"] / t, 4)},
        "always": {"matesKnown": round(n["matesKnown"] / t, 3), "matesRecent": round(n["matesRecent"] / t, 3),
                   "matesNow": round(n["matesNow"] / t, 3), "mateAge": round(n["mateAge"] / max(1, n["matesKnown"]), 3),
                   "rivalsKnown": round(n["rivalsKnown"] / t, 3), "rivalsRecent": round(n["rivalsRecent"] / t, 3),
                   "rivalsNow": round(n["rivalsNow"] / t, 3), "rivalAge": round(n["rivalAge"] / max(1, n["rivalsKnown"]), 3)},
        "kickChoices": summary(choices), "passChoices": summary(passes),
        "bursts": {**{k: round(v / g, 3) for k, v in sorted(bursts.items()) if k != "possessionMinutes"},
                   "perPossessionMinute": round(bursts["count"] / max(1e-9, bursts["possessionMinutes"]), 3)},
        **{name: {"ballSeen": round(n[name + "BallSeen"] / max(1, n[name + "Ticks"]), 4),
                  "ballUnknown": round(n[name + "BallUnknown"] / max(1, n[name + "Ticks"]), 4),
                  "rivalsRecent": round(n[name + "RivalsRecent"] / max(1, n[name + "Ticks"]), 3),
                  "rivalsNow": round(n[name + "RivalsNow"] / max(1, n[name + "Ticks"]), 3),
                  "matesRecent": round(n[name + "MatesRecent"] / max(1, n[name + "Ticks"]), 3)} for name in ("defending", "keeper")},
    }, games


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("teams", nargs="+")
    ap.add_argument("--env", default="11v11")
    ap.add_argument("--seconds", type=int, default=300)
    ap.add_argument("--count", type=int, default=6)
    ap.add_argument("--offset", type=int, default=45_000_000)
    ap.add_argument("--opponents", default="specs/intensity.json,specs/low-block.json")
    ap.add_argument("--out")
    args = ap.parse_args()
    opponents = [json.loads((HERE / p).read_text()) for p in args.opponents.split(",")]
    seed_list = seeds("06-learned-gaze", "train", args.count, args.offset)
    out = {"env": args.env, "seconds": args.seconds, "seeds": [seed_list[0], seed_list[-1]],
           "opponents": [o["label"] for o in opponents], "teams": {}, "games": {}}
    path = HERE / args.out if args.out else None
    if path and path.exists():
        out = json.loads(path.read_text())
    with Bridge() as bridge:
        for item in args.teams:
            name, spec = item.split("=")
            out["teams"][name], out["games"][name] = measure(bridge, json.loads((HERE / spec).read_text()), opponents, seed_list,
                                                              args.env, args.seconds)
            print(name, json.dumps(out["teams"][name]), flush=True)
            if path:
                write_json(path, out)


if __name__ == "__main__":
    main()
