"""Build results.json and ladder.json from the final `paired` outputs.

  python finalize.py

Reads results/final-around.json and results/final-rule.json (each against the
game's looks on the same openings) and, when present, the extra checks.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from report import write_json  # noqa: E402

LABELS = {"baseline": "Game's looks", "learned": "Look around", "reference": "Research scan rule"}
CAVEAT = "Goals did not move, and the gain rests on a sensor that sees the edge of the view as clearly as its centre."
ITERATIONS = [{
    "n": 1,
    "expected": "The option as committed: about +6 direct receptions per fifteen minutes, +0.8 shots, goal difference near zero, "
                "the research rule a little ahead.",
    "observed": "Validation, 6 openings: direct receptions +5.96 [+2.05, +9.86], shots +0.71, goal difference +0.21. "
                "The rule: +4.79, +1.50, 0.00.",
    "change": "None. Frozen at c0732db: the option met its expectation, and the rule's larger shot gain was inside both intervals.",
}]
# Every game this study ran, from the result files and the workers' cache. CPU is the workers' recorded time per
# pooled game. The trace, identity and clip runs did not record it.
SIMULATIONS = {
    "games": 2032, "simulatedMinutes": 9051, "decisions": 214_000_000, "cpuHours": 1.96,
    "split": {
        "development": {"games": 282, "simulatedMinutes": 1331, "note": "traces, the ablation and earlier development runs, five-minute openings"},
        "validation": {"games": 72, "simulatedMinutes": 1080},
        "final": {"games": 192, "simulatedMinutes": 2880},
        "extraChecks11v11": {"games": 160, "simulatedMinutes": 2400, "note": "both teams with the option, the intensity-plan team; shared games counted once"},
        "smallMatch": {"games": 1280, "simulatedMinutes": 1280},
        "identityProbesAndClips": {"games": 46, "simulatedMinutes": 80},
    },
    "note": "cpuHours is the workers' recorded time for the 1,758 pooled games. It excludes the traces, identity runs, coaching probes, clips and test suites.",
}


def load(name):
    path = HERE / "results" / name
    return json.loads(path.read_text()) if path.exists() else None


def per_team(p, arm, measure):
    """Mean per team per game for one arm of a paired output, over every panel."""
    games = sum(x["games"] for x in p["panels"]) / 2
    if measure in ("possession", "territory", "finalThird"):
        return sum(x[arm][measure] for x in p["panels"]) / len(p["panels"])
    return sum(x[arm][measure] for x in p["panels"]) / games


def summary(s, digits=3):
    return {"delta": round(s["mean"], digits), "ci95": [round(v, digits) for v in s["ci95"]],
            "boot95": [round(v, digits) for v in s["boot95"]], "n": s["n"],
            "gained": s["gained"], "equal": s["equal"], "lost": s["lost"], "signP": round(s["signP"], 4)}


def verdict(p):
    """The registered rule: direct receptions clear zero on both intervals and the goal-difference interval is not
    entirely below zero. A loss is the reverse on receptions, or a goal-difference interval entirely below zero."""
    d, g = p["pooled"]["direct"], p["pooled"]["gd"]
    gd_below = g["ci95"][1] < 0 and g["boot95"][1] < 0
    if d["ci95"][0] > 0 and d["boot95"][0] > 0 and not gd_below:
        return "win"
    if (d["ci95"][1] < 0 and d["boot95"][1] < 0) or gd_below:
        return "loss"
    return "null"


def bursts(panel, arm, seconds):
    games = panel["games"] / 2
    count = panel["flags"][arm]["contactBursts"]
    minutes = panel[arm]["possession"] * games * seconds / 60
    return {"bursts": count, "perGame": round(count / games, 2), "perPossessionMinute": round(count / minutes, 3)}


def arm_bursts(p, arm):
    seconds = p["seconds"]
    count = sum(x["flags"][arm]["contactBursts"] for x in p["panels"])
    minutes = sum(x[arm]["possession"] * x["games"] / 2 * seconds / 60 for x in p["panels"])
    return {"bursts": count, "perPossessionMinute": round(count / minutes, 3),
            "possession": round(per_team(p, arm, "possession"), 4)}


def main():
    around, rule = load("final-around.json"), load("final-rule.json")
    if not around or not rule:
        raise SystemExit("Run the final first")
    assert around["seeds"] == rule["seeds"] and around["baseline"] == rule["baseline"]
    measures = ["direct", "shots", "gd", "goals", "conceded", "shotsAgainst", "passes", "possession", "turnovers"]
    pa = around["pooled"]
    head = {"metric": "direct", "unit": "direct receptions per team per 15 minutes",
            "baseline": round(per_team(around, "baseline", "direct"), 3),
            "learned": round(per_team(around, "candidate", "direct"), 3),
            "delta": round(pa["direct"]["mean"], 3), "ci95": [round(v, 3) for v in pa["direct"]["ci95"]],
            "boot95": [round(v, 3) for v in pa["direct"]["boot95"]], "n": pa["direct"]["n"], "verdict": verdict(around),
            "sign": {"gained": pa["direct"]["gained"], "equal": pa["direct"]["equal"], "lost": pa["direct"]["lost"],
                     "p": round(pa["direct"]["signP"], 4)}}
    arms = {
        "baseline": {"label": LABELS["baseline"], **{m: round(per_team(around, "baseline", m), 4) for m in measures},
                     "flags": arm_bursts(around, "baseline")},
        "learned": {"label": LABELS["learned"], **{m: round(per_team(around, "candidate", m), 4) for m in measures},
                    "flags": arm_bursts(around, "candidate"),
                    "paired": {m: summary(pa[m]) for m in measures}},
        "reference": {"label": LABELS["reference"], **{m: round(per_team(rule, "candidate", m), 4) for m in measures},
                      "flags": arm_bursts(rule, "candidate"),
                      "paired": {m: summary(rule["pooled"][m]) for m in measures}, "verdict": verdict(rule)},
    }
    panels = []
    for pa_, pr in zip(around["panels"], rule["panels"]):
        assert pa_["opponent"] == pr["opponent"]
        panels.append({
            "opponent": pa_["opponent"], "games": pa_["games"] + pr["games"] // 2,
            "baseline": round(pa_["baseline"]["direct"] / (pa_["games"] / 2), 3),
            "learned": round(pa_["candidate"]["direct"] / (pa_["games"] / 2), 3),
            "reference": round(pr["candidate"]["direct"] / (pr["games"] / 2), 3),
            "delta": round(pa_["diff"]["direct"]["mean"], 3), "ci95": [round(v, 3) for v in pa_["diff"]["direct"]["ci95"]],
            "referenceDelta": round(pr["diff"]["direct"]["mean"], 3),
            "referenceCi95": [round(v, 3) for v in pr["diff"]["direct"]["ci95"]],
            "shots": {"learned": summary(pa_["diff"]["shots"]), "reference": summary(pr["diff"]["shots"])},
            "gd": {"learned": summary(pa_["diff"]["gd"]), "reference": summary(pr["diff"]["gd"])},
            "bursts": {"baseline": bursts(pa_, "baseline", around["seconds"]), "learned": bursts(pa_, "candidate", around["seconds"]),
                       "reference": bursts(pr, "candidate", rule["seconds"])},
            "flags": {"baseline": pa_["flags"]["baseline"], "learned": pa_["flags"]["candidate"], "reference": pr["flags"]["candidate"]},
        })

    extras = {}
    for key, name in (("bothTeams", "both.json"), ("intensityTeam", "intensity-team.json"), ("smallMatch", "small-match.json")):
        data = load(name)
        if data:
            extras[key] = data.get("summary", data) if key != "bothTeams" else {
                "a": data["a"], "b": data["b"], "games": data["games"], "perGame": data["perGame"],
                "diff": {k: summary(v) for k, v in data["diff"].items()}}
            if key != "bothTeams":
                extras[key] = {"candidate": data["candidate"], "baseline": data["baseline"], "games": data["games"],
                               "seconds": data["seconds"], "seeds": data["seeds"],
                               "pooled": {m: summary(data["pooled"][m]) for m in ("direct", "shots", "gd", "passes", "possession")},
                               "panels": [{"opponent": x["opponent"], "direct": summary(x["diff"]["direct"]),
                                           "gd": summary(x["diff"]["gd"])} for x in data["panels"]]}

    out = {
        "experiment": "10-scan-rule", "branch": "utkarsh/scan-rule",
        "title": "Look around, keep the ball in view",
        "question": "Can the game's own players find more teammates by keeping the ball at the edge of their view instead of its centre?",
        "caveat": CAVEAT,
        "labels": LABELS,
        "headline": head,
        "seeds": around["seeds"], "seconds": around["seconds"], "opponents": [x["opponent"] for x in around["panels"]],
        "arms": arms,
        "simulations": SIMULATIONS,
        "panels": panels,
        "extras": extras,
        "iterations": ITERATIONS,
    }
    write_json(HERE / "results.json", out)

    base = head["baseline"]
    entries = [{"id": "looks", "label": LABELS["baseline"], "kind": "baseline", "step": 0, "elo": base, "lo": base, "hi": base,
                "games": around["games"] // 2, "spec": "specs/looks.json"}]
    for id_, label, kind, step, p, spec in (("around", LABELS["learned"], "final", 1, around, "specs/around.json"),
                                            ("rule", LABELS["reference"], "opponent", 2, rule,
                                             "../06-learned-gaze/specs/rule-both11.json")):
        s = p["pooled"]["direct"]
        entries.append({"id": id_, "label": label, "kind": kind, "step": step, "elo": round(base + s["mean"], 2),
                        "lo": round(base + s["ci95"][0], 2), "hi": round(base + s["ci95"][1], 2),
                        "games": p["games"] // 2, "spec": spec})
    ladder = {"experiment": "10-scan-rule", "title": "Direct receptions per team per fifteen minutes", "env": "11v11",
              "metric": "direct receptions per 15 minutes", "learnerLabel": LABELS["learned"], "xLabel": "Arm",
              "anchor": {"id": "looks", "elo": base},
              "note": "Each arm against the game's looks on the same final openings, from both sides, pooled over the intensity "
                      "and low-block opponents. elo is the baseline mean plus the paired difference; lo and hi are its normal "
                      "95% interval, clustered by opening. The baseline is the anchor.",
              "mode": "anchored", "seconds": around["seconds"], "seeds": around["seeds"], "entries": entries}
    write_json(HERE / "ladder.json", ladder)
    print(json.dumps(head, indent=1))


if __name__ == "__main__":
    main()
