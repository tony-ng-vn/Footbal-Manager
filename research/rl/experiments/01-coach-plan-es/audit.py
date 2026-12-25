"""Audit of the final matches: what the counted shots are.

Replays the final panels with events kept. The matches are the same
deterministic matches the final score counted (the totals are asserted
against results/final.json), so this adds detail and scores nothing new.
For each arm and opponent it reports:

  shots            every strike the player meant as a shot (the scored count),
  attacks          shots merged when the same side shoots again within 5 s
                   (a rebound or a second attempt in the same attack),
  range            distance from goal when struck: median, share beyond 20 m,
  shooters         shots by shirt number,
  goals per shot   and goals per attack,
  openings         for the openings the evolved plan lost and its three
                   largest gains in each panel, every shot and goal of both
                   arms from both ends, to read what happened.

  python audit.py specs/final.json [count] [opponents]

For an audit of saved events, add --with-shots to evaluate.ts, then run
  python audit.py --from-evaluation evaluation.json --out audit.json
This checks the original panel events without independently replaying them.

`opponents` is a comma list of spec names in specs/, default intensity,low-block.
A run with one panel is answered from the cache when the other is added later.
"""
from __future__ import annotations

import argparse
import json
import math
from collections import Counter
from pathlib import Path

from lab import EXPERIMENT, HERE, Lab, job, seeds


def saved_games(report):
    if report["env"] != "11v11" or not 0 < report["seconds"] <= 900:
        raise ValueError("Expected 11v11 openings of at most fifteen minutes")
    seeds = report["seeds"]
    if not report["panels"] or seeds["count"] < 1 or seeds["last"] - seeds["first"] + 1 != seeds["count"]:
        raise ValueError("Missing panels or incomplete seed range")
    openings = list(range(seeds["first"], seeds["last"] + 1))
    index, results, opponents = [], [], []
    for o, (panel, scored) in enumerate(zip(report["registered"]["panels"], report["panels"], strict=True)):
        if panel["opponent"] != scored["opponent"]:
            raise ValueError("Mismatched opponent panels")
        opponents.append({"label": panel["opponent"]})
        expected = {(seed, side, arm) for seed in openings for side in (0, 1) for arm in ("candidate", "baseline")}
        for game in panel["games"]:
            seed, side, arm = game["seed"], game["side"], game["arm"]
            if (seed, side, arm) not in expected:
                raise ValueError("Unexpected or duplicate panel game")
            expected.remove((seed, side, arm))
            if "shotEvents" not in game:
                raise ValueError("This evaluation was saved without --with-shots")
            # Scores and shot totals are arm-relative. Events keep match team IDs.
            events = game["shotEvents"]
            score = game["score"][::-1] if side else game["score"]
            shots = game["shots"][::-1] if side else game["shots"]
            for team in (0, 1):
                goals = sum(e["team"] == team and e["kind"] == "goal" for e in events)
                strikes = sum(e["team"] == team and e["kind"] == "strike" and e["action"] == "shoot" for e in events)
                if (goals, strikes) != (score[team], shots[team]):
                    raise ValueError("Shot events disagree with the scored match")
            index.append((o, "reference" if arm == "baseline" else "evolved", seed, side))
            results.append({"events": events, "score": score, "metrics": [{"shots": n} for n in shots]})
        if expected:
            raise ValueError("Missing panel games")
    return opponents, openings, index, results


GAP = 5.0
parser = argparse.ArgumentParser(description=__doc__)
source = parser.add_mutually_exclusive_group(required=True)
source.add_argument("spec", type=Path, nargs="?")
source.add_argument("--from-evaluation", type=Path)
parser.add_argument("count", type=int, nargs="?", default=24)
parser.add_argument("opponents", nargs="?", default="intensity,low-block")
parser.add_argument("--out", type=Path)
args = parser.parse_args()
if args.from_evaluation:
    if not args.out or args.from_evaluation.resolve() == args.out.resolve():
        parser.error("Supply a separate --out for an audit of saved events")
    final = json.loads(args.from_evaluation.read_text())
    opponents, openings, index, results = saved_games(final)
    destination = args.out
    status = "checked saved events without simulation"
else:
    tuned = json.loads(args.spec.read_text())
    count = args.count
    baseline = json.loads((HERE / "specs/baseline.json").read_text())
    names = args.opponents.split(",")
    opponents = [json.loads((HERE / f"specs/{name}.json").read_text()) for name in names]
    openings = seeds(EXPERIMENT, "final", count)
    jobs, index = [], []
    for o, opponent in enumerate(opponents):
        for arm, spec in (("reference", baseline), ("evolved", tuned)):
            for seed in openings:
                for side in (0, 1):
                    jobs.append(job("11v11", opponent if side else spec, spec if side else opponent, seed, seconds=900, events=True))
                    index.append((o, arm, seed, side))
    with Lab("audit") as lab:
        results = lab.run(jobs)

    final = json.loads((HERE / "results/final.json").read_text()) if count == 24 and (HERE / "results/final.json").exists() else None
    destination = args.out or HERE / ("results/audit.json" if len(names) == 2 else f"results/audit-{'-'.join(names)}.json")
    status = f"fresh {lab.fresh} cached {lab.cached}"

cells: dict = {}
timelines: dict = {}  # (o, seed) -> arm -> side -> events
for (o, arm, seed, side), r in zip(index, results):
    c = cells.setdefault((o, arm), {"games": 0, "shots": 0, "attacks": 0, "goals": 0, "ranges": [], "shooters": Counter(),
                                    "against": 0, "attacksAgainst": 0, "conceded": 0})
    c["games"] += 1
    c["goals"] += r["score"][side]
    c["conceded"] += r["score"][1 - side]
    last = {0: -1e9, 1: -1e9}
    line = timelines.setdefault((o, seed), {}).setdefault(arm, {})["home" if side == 0 else "away"] = []
    for e in r["events"]:
        if e["kind"] == "goal" or (e["kind"] == "strike" and e.get("action") == "shoot"):
            line.append(f"{e['time']:.1f} {'for' if e['team'] == side else 'against'} {'GOAL' if e['kind'] == 'goal' else 'shot'}"
                        + ("" if e["kind"] == "goal" else f" {e.get('player', '?')}"))
        if e["kind"] != "strike" or e.get("action") != "shoot":
            continue
        fresh = e["time"] - last[e["team"]] > GAP
        last[e["team"]] = e["time"]
        if e["team"] == side:
            # Fifteen minutes stay inside the first half: home attacks +x, away attacks -x.
            goal_x = 52.5 if side == 0 else -52.5
            c["shots"] += 1
            c["attacks"] += fresh
            c["ranges"].append(math.hypot(goal_x - e["position"]["x"], e["position"]["y"]))
            c["shooters"][str(e.get("player", "?")).split("-")[-1]] += 1
        else:
            c["against"] += 1
            c["attacksAgainst"] += fresh
    assert sum(1 for e in r["events"] if e["kind"] == "strike" and e.get("action") == "shoot" and e["team"] == side) == r["metrics"][side]["shots"]

out = {"seeds": [openings[0], openings[-1]], "seconds": final["seconds"] if args.from_evaluation else 900, "mergeWithinSeconds": GAP, "panels": []}
if args.from_evaluation:
    out["source"] = "saved evaluation events"
for o, opponent in enumerate(opponents):
    panel = {"opponent": opponent["label"]}
    for arm in ("reference", "evolved"):
        c = cells[(o, arm)]
        ranges = sorted(c["ranges"])
        if final:
            scored_panel = final["panels"][o] if args.from_evaluation else next(p for p in final["panels"] if p["opponent"] == opponent["label"])
            scored = scored_panel["candidate" if arm == "evolved" else "baseline"]
            assert (scored["shots"], scored["shotsAgainst"], scored["goals"]) == (c["shots"], c["against"], c["goals"]), (arm, scored, c)
        panel[arm] = {
            "games": c["games"], "shots": c["shots"], "attacks": c["attacks"], "goals": c["goals"],
            "shotsAgainst": c["against"], "attacksAgainst": c["attacksAgainst"], "conceded": c["conceded"],
            "shotsPerAttack": round(c["shots"] / c["attacks"], 2) if c["attacks"] else None,
            "goalsPerShot": round(c["goals"] / c["shots"], 3) if c["shots"] else None,
            "goalsPerAttack": round(c["goals"] / c["attacks"], 3) if c["attacks"] else None,
            "medianRange": round(ranges[len(ranges) // 2], 1) if ranges else None,
            "longestRange": round(ranges[-1], 1) if ranges else None,
            "beyond20m": round(sum(1 for x in ranges if x > 20) / len(ranges), 3) if ranges else None,
            "shooters": dict(sorted(c["shooters"].items(), key=lambda kv: -kv[1])),
        }
        print(opponent["label"], arm, json.dumps(panel[arm]), flush=True)
    # Shot difference per opening, both ends, evolved minus reference: the registered measure, opening by opening.
    def diff(seed: int) -> float:
        t = timelines[(o, seed)]
        count = lambda arm, word: sum(1 for end in t[arm].values() for ev in end if ev.split()[1] == word and ev.split()[2] == "shot")
        return ((count("evolved", "for") - count("evolved", "against")) - (count("reference", "for") - count("reference", "against"))) / 2
    ranked = sorted(openings, key=diff)
    if final:
        panels = final["registered"]["panels"]
        lost = (panels[o] if args.from_evaluation else next(p for p in panels if p["opponent"] == opponent["label"]))["lostSeeds"]
        assert sorted((d["seed"], d["shotDiff"]) for d in lost) == sorted((s, diff(s)) for s in openings if diff(s) < 0), lost
    picked = [s for s in ranked if diff(s) < 0] + [s for s in ranked[::-1][:3] if diff(s) > 0]
    panel["openings"] = [{"seed": s, "shotDiff": diff(s), **timelines[(o, s)]} for s in picked]
    out["panels"].append(panel)
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(out, indent=1) + "\n")
print("matches the supplied score" if final else "no score to compare with", "|", status)
