"""Build results.json from the saved runs.

    python report.py [artifacts/rl/04]

Reads the window rows, the whole-minute and 11v11 comparisons and the chain
log, applies the registered decision rule and writes results.json beside
this file. Missing runs are left out and named under `missing`.
"""
import json
import re
import sys
from pathlib import Path

from analyze import load, summarize

HERE = Path(__file__).resolve().parent
ART = Path(sys.argv[1] if len(sys.argv) > 1 else "artifacts/rl/04")
DANGER = ["shot", "forward", "progress", "goal", "exposed"]
missing = []


def rows(name):
    path = ART / name
    if not path.exists() or not path.stat().st_size:
        missing.append(name)
        return None
    return load([str(path)])


def arm(data, name):
    if not data:
        return None
    try:
        s = summarize(data, name)
    except KeyError:
        return None
    m = s["measures"]
    rate = lambda k, side: round(100 * m[k][side] / max(1, s["windows"]), 3)
    out = {"arm": name, "seeds": s["seeds"], "windows": s["windows"], "outcomeChanged": s["outcomeChanged"],
           "reward": s["reward"]}
    for k in ["recovery"] + DANGER:
        out[k] = {"baselineWindows": m[k]["source"], "learnedWindows": m[k]["arm"], "baselineRate": rate(k, "source"),
                  "learnedRate": rate(k, "arm"), "gained": m[k]["added"], "lost": m[k]["removed"],
                  "delta": round(m[k]["delta"], 3), "ci95": [round(v, 3) for v in m[k]["ci95"]],
                  "boot95": [round(v, 3) for v in m[k]["boot95"]]}
    return out


def rule(usual, unfamiliar):
    """The registered decision rule."""
    if not usual or not unfamiliar:
        return "null"
    r = usual["recovery"]
    worse = any(p[k]["ci95"][0] > 0 and p[k]["boot95"][0] > 0 for p in (usual, unfamiliar) for k in DANGER)
    if (r["ci95"][1] < 0 and r["boot95"][1] < 0) or worse:
        return "loss"
    safe = all(p["exposed"]["delta"] <= 0 for p in (usual, unfamiliar))
    return "win" if r["ci95"][0] > 0 and r["boot95"][0] > 0 and safe else "null"


def table(data, names):
    return [a for a in (arm(data, n) for n in names) if a]


def read(path):
    path = Path(path)
    if not path.exists():
        missing.append(path.name)
        return None
    return json.loads(path.read_text())


final_usual, final_unfamiliar = rows("final-usual.jsonl"), rows("final-heldout.jsonl")
names = ["final@5", "final@1", "r1@5", "r2@5", "r3@5", "r4@5", "cover@1", "cover@5", "blip"]
usual, unfamiliar = arm(final_usual, "final@5"), arm(final_unfamiliar, "final@5")
verdict = rule(usual, unfamiliar)

by_opponent = []
if final_unfamiliar:
    for label in sorted({r["opponent"] for r in final_unfamiliar}):
        a = arm([r for r in final_unfamiliar if r["opponent"] == label], "final@5")
        if a:
            by_opponent.append({"opponent": label, "games": sum(1 for r in final_unfamiliar if r["opponent"] == label),
                                "windows": a["windows"], "baseline": a["recovery"]["baselineWindows"],
                                "learned": a["recovery"]["learnedWindows"], "delta": a["recovery"]["delta"], "ci95": a["recovery"]["ci95"]})

# Branches count nominal five-second scoring windows. A terminal event can end simulation earlier.
minutes = branches = 0
sources = {"oracle-usual.jsonl": "windows", "selection.jsonl": "windows", "validation-usual.jsonl": "windows",
           "validation-heldout.jsonl": "windows", "final-usual.jsonl": "windows", "final-heldout.jsonl": "windows",
           "states-r0.jsonl": "states", "states-r1.jsonl": "states"}
detail = {}
for name, kind in sources.items():
    path = ART / name
    if not path.exists():
        continue
    n = b = 0
    for line in open(path):
        if not line.strip():
            continue
        game = json.loads(line)
        n += 1
        if kind == "windows":
            for w in game["windows"]:
                for key, value in w["arms"].items():
                    # A forced arm is replayed whenever the span holds an eligible decision. A policy arm only where it switches,
                    # which is at least where the outcome differs.
                    span = key.split("@")[1] if "@" in key else "5"
                    eligible = w["count"].get(span, w["count"].get("5", 0)) > 0
                    b += int(eligible) if key.startswith("cover") or key == "blip" else int(value != w["src"])
        else:
            for r in game["rows"]:
                b += sum(1 for key in r["arms"] if key.startswith("cover") or r["took"])
    detail[name] = {"sourceMinutes": n, "branches": b}
    minutes += n
    branches += b
whole, transfer, ladder = read(ART / "whole-minute.json"), read(ART / "transfer-11v11.json"), read(HERE / "ladder.json")
games = minutes + sum(x["games"] for x in (whole, transfer, ladder) if x)
simulated = minutes + branches * 5 / 60 + sum(x["simulatedMinutes"] for x in (whole, transfer, ladder) if x)
# CPU: the collectors print their own CPU seconds. The earlier oracle run printed elapsed time only.
cpu = 640.0
log = ART / "chain.log"
if log.exists():
    cpu += sum(float(v) for v in re.findall(r"cpu ([0-9.]+) s", log.read_text()))
cpu += 40.0  # the interrupted first 59 openings of decision data, not logged
# The pool's per-game timers measure elapsed time and a sleeping laptop inflated them (5,371 s for 704 games).
# Charge those runs at the measured throughput instead: 0.33 s per 3v3 minute, 13.6 s per five-minute 11v11 opening.
cpu += sum(x["games"] * 0.33 for x in (whole, ladder) if x) + (transfer["games"] * 13.6 if transfer else 0)
# Demo openings scanned for clips: one source minute each.
demo = sum(len(re.findall(r"^seed 48\d+:", p.read_text(), flags=re.M)) for p in (log, ART / "clips-more.log") if p.exists())
cpu += demo * 0.45
minutes += demo
games += demo
simulated += demo
decisions = int(minutes * 60 * 20 * 6 + branches * 5 * 20 * 6 + sum(x["simulatedMinutes"] * 60 * 20 * (22 if x is transfer else 6)
                                                                      for x in (whole, transfer, ladder) if x))

headline = None
if usual:
    r = usual["recovery"]
    # The unit is drawn on the result card, so it stays short. The qualifiers live in the note.
    headline = {"metric": "recovery", "unit": "points of turnovers won back",
                "note": "Usual opponent (the hand-written team). Baseline and learned are the percentage of turnover windows with a "
                        "settled recovery within five seconds, with the policy on for those five seconds. Delta is in percentage points.",
                "higherIsBetter": True,
                "baseline": r["baselineRate"], "learned": r["learnedRate"], "delta": r["delta"], "ci95": r["ci95"], "boot95": r["boot95"],
                "n": usual["seeds"], "windows": usual["windows"], "gained": r["gained"], "lost": r["lost"], "verdict": verdict}

iterations = read(HERE / "iterations.json") or []
training = [json.loads(line) for line in open(HERE / "logs" / "training.jsonl")] if (HERE / "logs" / "training.jsonl").exists() else []
result = {
    "experiment": "04-press-or-cover", "branch": "utkarsh/press-or-cover",
    "title": "Press or cover after losing the ball?",
    "question": "Can a choice learned from the pursuer's private belief win the ball back more often without conceding more danger?",
    "headline": headline,
    "simulations": {"games": int(games), "simulatedMinutes": round(simulated, 1), "decisions": decisions, "cpuHours": round(cpu / 3600, 3),
                    "sourceMinutes": minutes, "fiveSecondBranches": branches, "demoMinutes": demo, "detail": detail,
                    "cpuNote": "Branch minutes and decisions use the full scoring horizon even when play stops early. Collectors report their own CPU seconds. The first oracle run is charged at its elapsed 640 s. "
                               "Pool runs are charged at measured throughput because their elapsed timers include laptop sleep."},
    "panels": by_opponent,
    "final": {"usual": table(final_usual, names), "unfamiliar": table(final_unfamiliar, names)},
    "validation": {"usual": table(rows("validation-usual.jsonl"), names), "unfamiliar": table(rows("validation-heldout.jsonl"), names)},
    "selection": read(HERE / "logs" / "selection.json"),
    "development": {"oracle": read(ART / "oracle-usual.json") and {
        k: {"better": v["windowsBetter"], "worse": v["windowsWorse"]} for k, v in read(ART / "oracle-usual.json")["oracle"].items()},
        "forced": table(rows("oracle-usual.jsonl"), ["cover@1", "cover@5"])},
    "training": [{k: t.get(k) for k in ("out", "span", "hold", "decisions", "openings", "meanGain", "oracle", "correlation", "chosen")}
                 for t in training],
    "wholeMinute": whole and {"games": whole["games"], "pooled": {k: whole["pooled"][k] for k in ("gd", "shots", "shotsAgainst", "recoveries", "goals", "conceded")},
                              "headToHead": whole.get("headToHead") and {k: whole["headToHead"][k] for k in ("games", "wins", "draws", "losses", "gd")},
                              "byOpponent": [{"opponent": p["opponent"], "games": p["games"], "baseline": p["baseline"]["gd"],
                                              "learned": p["candidate"]["gd"], "delta": round(p["diff"]["gd"]["mean"], 3),
                                              "ci95": [round(x, 3) for x in p["diff"]["gd"]["ci95"]]} for p in whole["panels"]],
                              "flags": [{"opponent": p["opponent"], **p["flags"]} for p in whole["panels"]]},
    "transfer11v11": transfer and {"games": transfer["games"], "seconds": transfer["seconds"],
                                   "pooled": {k: transfer["pooled"][k] for k in ("gd", "shots", "shotsAgainst", "recoveries", "goals", "conceded")},
                                   "flags": [{"opponent": p["opponent"], **p["flags"]} for p in transfer["panels"]]},
    "iterations": iterations,
    "missing": sorted(set(missing)),
}
(HERE / "results.json").write_text(json.dumps(result, indent=1) + "\n")
print("verdict", verdict, "| headline", headline)
print("missing", result["missing"])
