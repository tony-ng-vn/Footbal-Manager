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

`opponents` is a comma list of spec names in specs/, default intensity,low-block.
A run with one panel is answered from the cache when the other is added later.
"""
from __future__ import annotations

import json
import math
import sys
from collections import Counter

from lab import EXPERIMENT, HERE, Lab, job, seeds

tuned = json.loads(open(sys.argv[1]).read())
count = int(sys.argv[2]) if len(sys.argv) > 2 else 24
baseline = json.loads((HERE / "specs/baseline.json").read_text())
names = sys.argv[3].split(",") if len(sys.argv) > 3 else ["intensity", "low-block"]
opponents = [json.loads((HERE / f"specs/{name}.json").read_text()) for name in names]
openings = seeds(EXPERIMENT, "final", count)
GAP = 5.0
jobs, index = [], []
for o, opponent in enumerate(opponents):
    for arm, spec in (("reference", baseline), ("evolved", tuned)):
        for seed in openings:
            for side in (0, 1):
                jobs.append(job("11v11", opponent if side else spec, spec if side else opponent, seed, seconds=900, events=True))
                index.append((o, arm, seed, side))
with Lab("audit") as lab:
    results = lab.run(jobs)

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

final = json.loads((HERE / "results/final.json").read_text()) if count == 24 and (HERE / "results/final.json").exists() else None
out = {"seeds": [openings[0], openings[-1]], "seconds": 900, "mergeWithinSeconds": GAP, "panels": []}
for o, opponent in enumerate(opponents):
    panel = {"opponent": opponent["label"]}
    for arm in ("reference", "evolved"):
        c = cells[(o, arm)]
        ranges = sorted(c["ranges"])
        if final:
            scored = next(p for p in final["panels"] if p["opponent"] == opponent["label"])["candidate" if arm == "evolved" else "baseline"]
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
        lost = next(p for p in final["registered"]["panels"] if p["opponent"] == opponent["label"])["lostSeeds"]
        assert sorted((d["seed"], d["shotDiff"]) for d in lost) == sorted((s, diff(s)) for s in openings if diff(s) < 0), lost
    picked = [s for s in ranked if diff(s) < 0] + [s for s in ranked[::-1][:3] if diff(s) > 0]
    panel["openings"] = [{"seed": s, "shotDiff": diff(s), **timelines[(o, s)]} for s in picked]
    out["panels"].append(panel)
(HERE / "results").mkdir(exist_ok=True)
(HERE / ("results/audit.json" if len(names) == 2 else f"results/audit-{'-'.join(names)}.json")).write_text(json.dumps(out, indent=1) + "\n")
print("matches the final score" if final else "no final score to compare with", "| fresh", lab.fresh, "cached", lab.cached)
