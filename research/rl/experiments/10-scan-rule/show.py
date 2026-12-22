"""Print the trace and the paired results as small tables.

  python show.py trace results/trace-dev.json
  python show.py paired results/dev-*.json [--measures direct,shots,gd]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path


def trace(path):
    d = json.loads(Path(path).read_text())
    teams = d["teams"]
    print(f"{d['env']} {d['seconds']} s, seeds {d['seeds']}, opponents {d['opponents']}")
    rows = [
        ("direct receptions per game", lambda t: t["perGame"]["direct"]),
        ("passes per game", lambda t: t["perGame"]["passes"]),
        ("shots per game", lambda t: t["perGame"]["shots"]),
        ("possession", lambda t: t["perGame"]["possession"]),
        ("look: at the ball", lambda t: t["lookShare"]["ball"]),
        ("look: away from the ball", lambda t: t["lookShare"]["away"]),
        ("look: none (torso)", lambda t: t["lookShare"]["none"]),
        ("degrees off the ball when away", lambda t: t["awayDegrees"]),
        ("turns per player-minute", lambda t: t["turnsPerPlayerMinute"]),
        ("ball seen now", lambda t: t["ball"]["seen"]),
        ("ball remembered", lambda t: t["ball"]["remembered"]),
        ("ball unknown", lambda t: t["ball"]["unknown"]),
        ("believed ball outside the cone", lambda t: t["ball"]["outOfCone"]),
        ("always: teammates remembered", lambda t: t["always"]["matesKnown"]),
        ("always: teammates seen <= 0.6 s", lambda t: t["always"]["matesRecent"]),
        ("always: opponents seen <= 0.6 s", lambda t: t["always"]["rivalsRecent"]),
        ("kick choices per game", lambda t: t["kickChoices"]["perGame"]),
        ("choice: passes scored", lambda t: t["kickChoices"]["passOptions"]),
        ("choice: teammates seen <= 0.6 s", lambda t: t["kickChoices"]["matesRecent"]),
        ("choice: teammates forgotten", lambda t: t["kickChoices"]["matesForgotten"]),
        ("choice: mean teammate age", lambda t: t["kickChoices"]["mateAge"]),
        ("choice: opponents seen <= 0.6 s", lambda t: t["kickChoices"]["rivalsRecent"]),
        ("choice: mean opponent age", lambda t: t["kickChoices"]["rivalAge"]),
        ("pass: passes scored", lambda t: t["passChoices"]["passOptions"]),
        ("pass: teammates seen <= 0.6 s", lambda t: t["passChoices"]["matesRecent"]),
        ("pass: mean teammate age", lambda t: t["passChoices"]["mateAge"]),
        ("pass: mean opponent age", lambda t: t["passChoices"]["rivalAge"]),
        ("defending: ball seen now", lambda t: t.get("defending", {}).get("ballSeen", float("nan"))),
        ("defending: opponents seen <= 0.6 s", lambda t: t.get("defending", {}).get("rivalsRecent", float("nan"))),
        ("defending: opponents seen now", lambda t: t.get("defending", {}).get("rivalsNow", float("nan"))),
        ("keeper: ball seen now", lambda t: t.get("keeper", {}).get("ballSeen", float("nan"))),
        ("keeper: ball unknown", lambda t: t.get("keeper", {}).get("ballUnknown", float("nan"))),
        ("keeper: opponents seen <= 0.6 s", lambda t: t.get("keeper", {}).get("rivalsRecent", float("nan"))),
    ]
    names = list(teams)
    print("| Measure | " + " | ".join(names) + " |")
    print("| --- | " + " | ".join("---:" for _ in names) + " |")
    for label, get in rows:
        print(f"| {label} | " + " | ".join(f"{get(teams[n]):.3g}" for n in names) + " |")
    for n in names:
        t = teams[n]
        print(f"\n{n}: share of open-play outfield time by action and look")
        for a, looks in sorted(t["lookByAction"].items(), key=lambda kv: -sum(kv[1].values())):
            print(f"  {a:8s} {sum(looks.values()):.3f}  none {looks['none']:.3f}  ball {looks['ball']:.3f}  away {looks['away']:.3f}")
        if t.get("ruleLooks"):
            print("  rule looks:", {k: v for k, v in t["ruleLooks"].items() if v})


def paired(paths, measures):
    print("| Arm | n | " + " | ".join(measures) + " | bursts c/b | possession c/b |")
    print("| --- | ---: | " + " | ".join("---" for _ in measures) + " | --- | --- |")
    for path in paths:
        d = json.loads(Path(path).read_text())
        p = d["pooled"]
        cells = []
        for m in measures:
            s = p[m]
            cells.append(f"{s['mean']:+.2f} [{s['ci95'][0]:+.2f}, {s['ci95'][1]:+.2f}] {s['gained']}/{s['equal']}/{s['lost']}")
        cb = sum(x["flags"]["candidate"]["contactBursts"] for x in d["panels"])
        bb = sum(x["flags"]["baseline"]["contactBursts"] for x in d["panels"])
        cp = sum(x["candidate"]["possession"] for x in d["panels"]) / len(d["panels"])
        bp = sum(x["baseline"]["possession"] for x in d["panels"]) / len(d["panels"])
        print(f"| {d['candidate']} | {p['direct']['n']} | " + " | ".join(cells) + f" | {cb}/{bb} | {cp:.3f}/{bp:.3f} |")


if __name__ == "__main__":
    if sys.argv[1] == "trace":
        trace(sys.argv[2])
    else:
        args = sys.argv[2:]
        measures = ["direct", "passes", "shots", "gd"]
        if "--measures" in args:
            i = args.index("--measures")
            measures = args[i + 1].split(",")
            args = args[:i] + args[i + 2:]
        paired(args, measures)
