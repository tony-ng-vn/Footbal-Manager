"""Assemble results.json from the scored files in results/ and the ledger of matches.

  python build_results.py

Reads results/final.json (written by evaluate.ts on the final openings),
results/validation.json, results/selection.json, results/transfer.json,
results/audit.json, ladder.json, media.json, iterations.json, the trace logs
and the ledger of fresh matches under artifacts. Writes results.json in the
shared shape (research/rl/TEMPLATE/SCHEMAS.md) with this experiment's
registered measure, shot difference, as the headline.
"""
from __future__ import annotations

import json

from lab import HERE, REFERENCE, NUMBERS, ledger_totals


def read(name: str):
    path = HERE / name
    return json.loads(path.read_text()) if path.exists() else None


def r(x: float, n: int = 4) -> float:
    return round(float(x), n)


final = read("results/final.json")
reg = final["registered"]
pooled = reg["pooled"]["shotDiff"]
HELD_OUT = {"Low block"}
panels = []
for std, mine in zip(final["panels"], reg["panels"]):
    d = mine["diff"]["shotDiff"]
    panels.append({
        "opponent": std["opponent"], "heldOut": std["opponent"] in HELD_OUT, "games": std["games"],
        "baseline": r(mine["baseline"]["shotDiff"]), "learned": r(mine["candidate"]["shotDiff"]),
        "delta": r(d["mean"]), "ci95": [r(v) for v in d["ci95"]], "boot95": [r(v) for v in d["boot95"]],
        "sign": {"gained": d["gained"], "equal": d["equal"], "lost": d["lost"]},
        "shots": {"baseline": std["baseline"]["shots"], "learned": std["candidate"]["shots"]},
        "shotsAgainst": {"baseline": std["baseline"]["shotsAgainst"], "learned": std["candidate"]["shotsAgainst"]},
        "goals": {"baseline": [std["baseline"]["goals"], std["baseline"]["conceded"]], "learned": [std["candidate"]["goals"], std["candidate"]["conceded"]]},
        "passes": {"baseline": std["baseline"]["passes"], "learned": std["candidate"]["passes"]},
        "possession": {"baseline": r(std["baseline"]["possession"]), "learned": r(std["candidate"]["possession"])},
        "territory": {"baseline": r(std["baseline"]["territory"]), "learned": r(std["candidate"]["territory"])},
        "finalThird": {"baseline": r(std["baseline"]["finalThird"]), "learned": r(std["candidate"]["finalThird"])},
        "coachAdjustments": {"baseline": r(mine["baseline"]["coach"], 3), "learned": r(mine["candidate"]["coach"], 3)},
        "flags": std["flags"],
        "lostSeeds": mine.get("lostSeeds", []),
    })
games = sum(p["games"] for p in panels) / 2
headline = {
    "metric": "shotDiff", "unit": "shots per 15 minutes (for minus against)",
    "baseline": r(sum(p["baseline"] * p["games"] for p in panels) / (2 * games)),
    "learned": r(sum(p["learned"] * p["games"] for p in panels) / (2 * games)),
    "delta": r(pooled["mean"]), "ci95": [r(v) for v in pooled["ci95"]], "boot95": [r(v) for v in pooled["boot95"]],
    "n": pooled["n"], "verdict": None, "higherIsBetter": True,
    "sign": {"gained": pooled["gained"], "equal": pooled["equal"], "lost": pooled["lost"]},
    "note": "Registered measure: shot difference per fifteen-minute opening, the evolved plan minus the reference plan on the same "
            "opening from both ends, pooled over the frozen pressing side and the held-out low block. Against the pressing side "
            "alone the gain is +1.58 (+1.02 to +2.14).",
}
# The registered rule: pooled interval clear of zero, held-out panel not negative, shots conceded not up.
held = next(p for p in panels if p["heldOut"])
conceded = final["pooled"]["shotsAgainst"]["mean"]
clear = pooled["ci95"][0] > 0 and pooled["boot95"][0] > 0
below = pooled["ci95"][1] < 0 and pooled["boot95"][1] < 0
headline["verdict"] = "win" if clear and held["delta"] >= 0 and conceded <= 0 else "loss" if below else "null"
headline["rule"] = {"pooledClearOfZero": clear, "heldOutDelta": held["delta"], "shotsConcededDelta": r(conceded)}

# Matches by phase. Scripts in this folder log every fresh match to the ledger. The shared paired and
# ladder commands keep their own cache, so their matches are read from their output files. trace.ts
# plays outside both: one opening per seed listed in each trace log. Clip recordings play from kickoff
# to the end of each clip, twice per comparison.
#
# CPU time: the laptop slept during the run and was shared, so the per-match wall-clock timers are not
# CPU time. Measured CPU cost per fifteen-minute opening: 9.8 s on a quiet machine (the final), 19.8 s
# under contention (validation) and 30.8 s on a heavily loaded machine (the transfer matches: 24.6
# worker CPU-minutes for eight ninety-minute matches). Every simulated fifteen minutes is charged 15 s.
CPU_SECONDS_PER_OPENING = 15.0
ledger = ledger_totals()
phases = {name: {"games": t["games"], "simulatedMinutes": t["simulatedMinutes"]} for name, t in ledger.items()}
traced = 0
for name in ("trace", "trace-r1", "trace-final", "trace-final-low-block", "trace-reference-low-block"):
    log = read(f"logs/{name}.json")
    traced += len(log["seeds"]) if log else 0
phases["trace.ts"] = {"games": traced, "simulatedMinutes": traced * 15.}
for name in ("ladder.json", "results/validation.json", "results/final.json"):
    d = read(name)
    if d:
        phases[name] = {"games": d["games"], "simulatedMinutes": d["simulatedMinutes"]}
media = read("media.json")
if media:
    clips = media["clips"]
    phases["record"] = {"games": 2 * len(clips), "simulatedMinutes": sum(2 * c["to"] for c in clips) / 60}
for t in phases.values():
    t["simulatedMinutes"] = round(t["simulatedMinutes"], 1)
    t["cpuHours"] = round(t["simulatedMinutes"] / 15 * CPU_SECONDS_PER_OPENING / 3600, 3)
TRAINING = ("train-r1", "train-r2", "compare-bridge")
total_minutes = sum(t["simulatedMinutes"] for t in phases.values())
simulations = {
    "games": int(sum(t["games"] for t in phases.values())), "simulatedMinutes": round(total_minutes, 1),
    "decisions": int(total_minutes * 60 * 20 * 22), "cpuHours": round(sum(t["cpuHours"] for t in phases.values()), 2),
    "gamesLabel": "matches played",
    "decisionsNote": "player decision ticks: 22 players at 20 Hz over every simulated minute",
    "cpuHoursNote": f"Estimated from simulated minutes at {CPU_SECONDS_PER_OPENING:g} CPU-seconds per fifteen minutes, the midpoint of 9.8 "
                    "on a quiet machine and 19.8 under contention. The transfer matches, on a heavily loaded machine, used 30.8, so the "
                    "true total lies between about 5 and 16 CPU hours. The laptop slept during the runs, so the per-match timers are not used.",
    "training": {"games": sum(t["games"] for k, t in phases.items() if k in TRAINING),
                 "simulatedMinutes": round(sum(t["simulatedMinutes"] for k, t in phases.items() if k in TRAINING), 1)},
    "byPhase": phases,
}

frozen = read("specs/final.json")
what_changed = {
    "numbers": [{"name": k, "reference": REFERENCE["possession"][k], "pressingSide": REFERENCE["intensity"][k],
                 "evolved": frozen["planValues"][k]} for k in NUMBERS],
    "summary": "The team stands 1.4 m higher, closes down sooner and screens passing lanes from further away, values forward "
               "passes over open room, and its pivot and two eights stop dropping to show for the ball. Its press and direct "
               "numbers end above the reference pressing side's own.",
}

out = {
    "experiment": "01-coach-plan-es", "branch": "utkarsh/coach-plan-es",
    "title": "Evolving the coach's game plan",
    "question": "Can trial and error on five coaching numbers turn a passing side that almost never shoots into one that out-shoots its opponents?",
    "caveat": "Most of the gain is against a low block that never presses; against the pressing side it is +1.6 shots per 15 minutes, won by becoming a pressing side.",
    "headline": headline,
    "simulations": simulations, "panels": panels,
    "headToHead": final.get("headToHead"),
    "seeds": {"final": final["seeds"], "validation": (read("results/validation.json") or {}).get("seeds"),
              "selection": (read("results/selection.json") or {}).get("seeds"),
              "train": "cause trace 100,000,000 to 100,000,005; start comparison 100,005,000 to 100,005,005; round 1 from 100,010,000 and round 2 from 100,020,000, fresh openings every generation",
              "demo": "180,000,000 to 180,000,119", "transfer": (read("results/transfer.json") or {}).get("seeds")},
    "seconds": final["seconds"], "candidate": final["candidate"], "baselineLabel": final["baseline"],
    "frozenPlan": frozen, "whatChanged": what_changed,
}
validation = read("results/validation.json")
if validation:
    out["validation"] = {"seeds": validation["seeds"], "games": validation["games"], "panels": [
        {"opponent": p["opponent"], "delta": r(p["diff"]["shotDiff"]["mean"]), "ci95": [r(v) for v in p["diff"]["shotDiff"]["ci95"]],
         "sign": {k: p["diff"]["shotDiff"][k] for k in ("gained", "equal", "lost")}, "flags": s["flags"]}
        for p, s in zip(validation["registered"]["panels"], validation["panels"])]}
selection = read("results/selection.json")
if selection:
    out["selection"] = {"seeds": selection["seeds"], "measure": selection["measure"], "selected": selection["selected"],
                        "fitness": {row["id"]: r(row["fitness"], 3) for row in selection["table"]}}
transfer = read("results/transfer.json")
if transfer:
    out["transfer"] = {"what": "full ninety-minute matches against the frozen pressing side, each opening once at home and once away",
                       "seeds": transfer["seeds"], "totals": transfer["totals"], "games": transfer["games"]}
audit = read("results/audit.json")
out["exploitAudit"] = {
    "flags": {p["opponent"]: p["flags"] for p in panels},
    "flagsNote": "contactBursts: four contacts inside 0.1 s; repeatStrikes: the same player strikes again within 0.1 s; "
                 "concentrated: a player with over 75% of 20 or more team contacts; outside: furthest a runner left the pitch, metres (limit 1.5).",
    **({"shots": audit} if audit else {}),
}
ladder = read("ladder.json")
if ladder:
    out["ladder"] = {"file": "ladder.json", "seeds": ladder["seeds"], "games": ladder["games"],
                     "entries": [{k: e[k] for k in ("id", "label", "kind", "step", "elo", "lo", "hi")} for e in ladder["entries"]]}
out["promotion"] = {
    "promotable": False,
    "why": "The evidence gates pass, but the evolved numbers press harder and play more directly than the reference pressing side, "
           "so the game would lose its possession style. tests/eleven-coaching.test.ts asserts that the pressing side presses more "
           "and plays more directly than the possession side, and the evolved numbers fail it.",
    "needs": ["a decision by the tactics owner on what the possession side is for",
              "if it must stay a possession side, a new search with that constraint registered and fresh final seeds",
              "otherwise one labelled commit changing the five numbers in src/eleven/coaching.ts, the style test rewritten on purpose, npm test green",
              "more full-match transfer evidence and a held-out opponent that presses"],
}
out["iterations"] = read("iterations.json") or []
(HERE / "results.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
print(json.dumps({"headline": headline, "simulations": {k: v for k, v in simulations.items() if k != "byPhase"}}, indent=1))
