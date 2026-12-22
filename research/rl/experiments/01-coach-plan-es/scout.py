"""Find clip moments and draw the shot map from demo openings.

Plays the reference plan and a tuned plan at home against an opponent on the
same demo openings with events kept, then lists every shot and goal with its
match time, and writes the shot positions of both arms to shotmap.json.
Demo openings are for looking, never for statistics.

With a shorter `seconds` and output `-` it only lists the early shots, to find
clips that start at kickoff, where the two recordings are still the same match.

  python scout.py specs/final.json [count] [offset] [opponent-spec] [output] [seconds]
"""
from __future__ import annotations

import json
import sys

from lab import EXPERIMENT, HERE, INTENSITY, POSSESSION, Lab, job, seeds

tuned = json.loads(open(sys.argv[1]).read())
count = int(sys.argv[2]) if len(sys.argv) > 2 else 8
offset = int(sys.argv[3]) if len(sys.argv) > 3 else 0
opponent = json.loads(open(sys.argv[4]).read()) if len(sys.argv) > 4 else INTENSITY
output = sys.argv[5] if len(sys.argv) > 5 else "shotmap.json"
seconds = int(sys.argv[6]) if len(sys.argv) > 6 else 900
demo = seeds(EXPERIMENT, "demo", count, offset)
arms = [("reference", POSSESSION), ("tuned", tuned)]
jobs = [job("11v11", spec, opponent, seed, seconds=seconds, events=True) for seed in demo for _, spec in arms]
with Lab("media") as lab:
    results = lab.run(jobs)

shots = {name: [] for name, _ in arms}
against = {name: [] for name, _ in arms}
for i, r in enumerate(results):
    seed, (name, _) = demo[i // 2], arms[i % 2]
    line = []
    for e in r["events"]:
        shot = e["kind"] == "strike" and e.get("action") == "shoot"
        if not shot and e["kind"] != "goal":
            continue
        # The home side attacks +x in the first half, so these positions are already in its attack direction.
        if shot:
            (shots if e["team"] == 0 else against)[name].append({"seed": seed, "time": round(e["time"], 2), "x": round(e["position"]["x"], 2),
                                                               "y": round(e["position"]["y"], 2), "speed": round(e.get("speed", 0), 1),
                                                               "player": e.get("player")})
        line.append(f"{'us' if e['team'] == 0 else 'them'}:{'shot' if shot else 'GOAL'}@{e['time']:.1f}" + (f"({e.get('player')})" if shot else ""))
    print(seed, f"{name:9s}", "score", r["score"], "shots", [r["metrics"][0]["shots"], r["metrics"][1]["shots"]], " ".join(line), flush=True)

if output == "-":
    sys.exit(0)
(HERE / output).write_text(json.dumps({
    "note": "Illustration from demo openings with the possession side at home. Not a statistic: see REPORT.md for the scored result.",
    "seeds": [demo[0], demo[-1]], "seconds": seconds, "opponent": {"intensity": "Pressing side"}.get(opponent["label"], opponent["label"]),
    "tunedLabel": tuned["label"],
    "pitch": {"length": 105, "width": 68}, "attacks": "+x",
    "reference": {"shots": shots["reference"], "shotsAgainst": against["reference"]},
    "tuned": {"shots": shots["tuned"], "shotsAgainst": against["tuned"]}}, indent=1) + "\n")
print("shots for:", {k: len(v) for k, v in shots.items()}, "against:", {k: len(v) for k, v in against.items()})
