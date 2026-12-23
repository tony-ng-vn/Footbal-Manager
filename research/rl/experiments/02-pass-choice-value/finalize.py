"""Build results.json from the saved evaluation outputs. No simulation runs here.

  python finalize.py            # reads logs/*.json, ladder.json and notes.json, writes results.json

Every number in results.json is copied from a file written by a core
command or a training log in logs/. notes.json holds the hand-written
parts: the iteration journal and the frozen choice.
"""
from __future__ import annotations

import json
from pathlib import Path

from common import EXPERIMENT, HERE, NAMES
from report import headline_from_paired, panels_from_paired

LOGS = HERE / "logs"
CPU3 = 0.124  # seconds of one worker per simulated 3v3 minute, see cpuNote. The 11v11 rate is measured from the transfer run
# Hand-set reference arms on the final's openings: id and a short label for charts.
CONTROLS = [("flat-dose", "Flat dose: shot +2.5, pass -1.9"), ("shoot-100", "Every shot +1"), ("shoot-200", "Every shot +2"),
            ("shoot-300", "Every shot +3"), ("pass-less-100", "Every pass -1")]
NOTES = {"shoot:always": "any shot", "shoot:pressure": "an opponent is on the ball carrier",
         "shoot:near goal": "the ball is close to the goal", "shoot:open lane": "no remembered opponent near the shot line",
         "shoot:square on": "the ball is in front of goal, not wide of it", "pass:always": "any pass",
         "pass:pressure": "an opponent is on the ball carrier", "pass:near goal": "the ball is close to the goal",
         "pass:progress": "the pass ends closer to goal (per 5 m)", "pass:open lane": "no remembered opponent near the pass line",
         "pass:space": "room around the arrival point", "pass:length": "pass distance (per 10 m)",
         "pass:stale look": "the receiver was last seen up to 0.6 s ago", "carry:progress": "the touch ends closer to goal (per 5 m)",
         "carry:open lane": "no remembered opponent near the touch line", "carry:space": "room around where the touch ends",
         "shoot:turn needed": "how far the player must turn round the ball to shoot (per radian)",
         "pass:turn needed": "how far the player must turn round the ball to pass (per radian)",
         "carry:turn needed": "how far the player must turn round the ball to take the touch (per radian)"}


def load(path: Path):
    return json.loads(path.read_text()) if path.exists() else None


def lines(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def summary(s: dict) -> dict:
    return {"mean": round(s["mean"], 4), "ci95": [round(v, 4) for v in s["ci95"]], "boot95": [round(v, 4) for v in s["boot95"]],
            "n": s["n"], "gained": s["gained"], "equal": s["equal"], "lost": s["lost"], "signP": round(s["signP"], 5)}


def per_game(paired: dict, arm: str, measure: str) -> float:
    games = sum(p["games"] for p in paired["panels"]) / 2
    return round(sum(p[arm][measure] for p in paired["panels"]) / games, 4)


def flags(paired: dict) -> dict:
    out = {arm: {"contactBursts": 0, "repeatStrikes": 0, "concentrated": 0, "outside": 0.} for arm in ("candidate", "baseline")}
    for p in paired["panels"]:
        for arm in out:
            f = p["flags"][arm]
            out[arm]["contactBursts"] += f["contactBursts"]
            out[arm]["repeatStrikes"] += f["repeatStrikes"]
            out[arm]["concentrated"] += f["concentrated"]
            out[arm]["outside"] = round(max(out[arm]["outside"], f["outside"]), 3)
    return out


def head_to_head(paired: dict) -> dict | None:
    h = paired.get("headToHead")
    if not h:
        return None
    return {"games": h["games"], "wins": h["wins"], "draws": h["draws"], "losses": h["losses"],
            "goalsFor": h["candidate"]["goals"], "goalsAgainst": h["candidate"]["conceded"],
            "shots": h["candidate"]["shots"], "shotsAgainst": h["candidate"]["shotsAgainst"],
            "gd": summary(h["gd"]), "flags": h["flags"]}


def block(paired: dict) -> dict:
    """One paired evaluation in a compact, chart-ready shape."""
    measures = ("gd", "points", "goals", "conceded", "shots", "shotsAgainst", "passes", "direct", "completed", "turnovers",
                "recoveries", "possession", "territory")
    return {"env": paired["env"], "seconds": paired["seconds"], "seeds": paired["seeds"], "games": paired["games"],
            "verdict": paired["verdict"],
            "pooled": {m: summary(paired["pooled"][m]) for m in measures} if paired.get("pooled") else None,
            "perGame": {arm: {m: per_game(paired, arm, m) for m in measures if m not in ("gd", "points", "possession", "territory")}
                        for arm in ("candidate", "baseline")} if paired["panels"] else None,
            "panels": [{"opponent": p["opponent"], "games": p["games"],
                        **{m: summary(p["diff"][m]) for m in ("gd", "shots", "direct", "turnovers")},
                        "baselineGd": p["baseline"]["gd"], "learnedGd": p["candidate"]["gd"], "flags": p["flags"]}
                       for p in paired["panels"]],
            "flags": flags(paired) if paired["panels"] else None, "headToHead": head_to_head(paired)}


def references(final: dict) -> dict | None:
    """The hand-set arms on the final's openings, and how much of the learned gain each explains."""
    learned = final["pooled"]["gd"]["mean"]
    rows = []
    for name, short in CONTROLS:
        arm, versus = load(LOGS / f"control-{name}.json"), load(LOGS / f"final-vs-control-{name}.json")
        if not arm:
            continue
        # Same openings, same baseline games: the baseline arm must be the final's own.
        assert arm["seeds"] == final["seeds"] and per_game(arm, "baseline", "goals") == per_game(final, "baseline", "goals")
        gd = arm["pooled"]["gd"]
        row = {"id": name, "label": short, "spec": f"specs/control-{name}.json", "vsBaseline": summary(gd),
               "share": round(gd["mean"] / learned, 3),
               "perGame": {m: per_game(arm, "candidate", m) for m in ("goals", "conceded", "shots", "passes", "direct", "turnovers")},
               "flags": flags(arm)["candidate"], "learnedMinusArm": None, "learnedClearlyAhead": None}
        if versus:
            v = versus["pooled"]["gd"]
            row["learnedMinusArm"] = summary(v)
            row["learnedClearlyAhead"] = v["ci95"][0] > 0 and v["boot95"][0] > 0
        rows.append(row)
    if not rows:
        return None
    best = max(rows, key=lambda r: r["vsBaseline"]["mean"])
    flat = next((r for r in rows if r["id"] == "flat-dose"), None)
    complete = len(rows) == len(CONTROLS) and all(r["learnedMinusArm"] for r in rows)
    return {"note": "Hand-set teams, the baseline plus value.ts in open play with one or two fixed weights. Scored with the final's "
                    "command on its openings. share = arm's gain over the baseline / learned gain, same games.",
            "learned": {"vsBaseline": summary(final["pooled"]["gd"]),
                        "perGame": {m: per_game(final, "candidate", m) for m in ("goals", "conceded", "shots", "passes", "direct", "turnovers")},
                        "flags": flags(final)["candidate"]},
            "baselinePerGame": {m: per_game(final, "baseline", m) for m in ("goals", "conceded", "shots", "passes", "direct", "turnovers")},
            "arms": rows, "best": best["id"], "shareBest": best["share"], "shareFlatDose": flat and flat["share"],
            "complete": complete,
            "onlyShootMorePassLess": complete and not all(r["learnedClearlyAhead"] for r in rows)}


def main():
    notes = load(HERE / "notes.json") or {}
    final, validation = load(LOGS / "final.json"), load(LOGS / "validation.json")
    transfer = {name: load(LOGS / f"{name}.json") for name in ("transfer-11v11", "transfer-11v11-flat-dose", "transfer-11v11-final-vs-flat-dose")}
    ladder = load(HERE / "ladder.json")
    behaviour = load(LOGS / "behaviour.json")
    frozen = load(HERE / "specs" / "final.json")

    # Simulation totals, from the files each run wrote. A game counts once: an arm whose games were
    # already played by an earlier run (the baseline arm of a reference arm, every game of a
    # learned-against-arm comparison) came from the match cache and adds nothing.
    games3 = timer = 0.
    games11 = seconds11 = 0.
    parts: dict[str, dict] = {}

    def add(name: str, games: float, timer_seconds: float, seconds: float = 60, env: str = "3v3"):
        nonlocal games3, timer, games11, seconds11
        if not games:
            return
        p = parts.setdefault(name, {"games": 0, "simulatedMinutes": 0.})
        p["games"] += int(games)
        p["simulatedMinutes"] += games * seconds / 60
        timer += timer_seconds
        if env == "3v3":
            games3 += games
        else:
            games11 += games
            seconds11 += games * seconds

    for path in sorted(LOGS.glob("probe-*.json")):
        d = load(path)
        add("lever probes", d["games"], d["cpuSeconds"])
    for path in sorted(LOGS.glob("*.centre.jsonl")):
        for row in lines(path):
            add("training: " + path.name.split(".")[0], row["games"], row["cpuSeconds"])
    for path in sorted(LOGS.glob("pg*.training.jsonl")):
        for row in lines(path):
            add("training: " + path.name.split(".")[0], row["games"], row["cpuSeconds"])
    for path in sorted(LOGS.glob("selection-*.json")):
        d = load(path)
        add("selection", d["games"], d["cpuSeconds"])
    for path in sorted(LOGS.glob("validation*.json")):
        d = load(path)
        add("validation", d["games"], d["cpuSeconds"], d["seconds"])
    if final:
        add("final", final["games"], final["cpuSeconds"], final["seconds"])
    for name, _ in CONTROLS:
        d = load(LOGS / f"control-{name}.json")
        if d:  # the baseline arm is the final's own
            add("reference arms", d["games"] / 2, d["cpuSeconds"] / 2, d["seconds"])
    if ladder:
        n = ladder.get("games") or sum(p.get("games", 0) for p in ladder.get("pairs", []))
        add("ladder", n, 0, ladder.get("seconds", 60))
    if behaviour:
        add("behaviour", behaviour["baseline"]["games"] + behaviour["learned"]["games"], 0)
    for name, d in transfer.items():
        if d:  # the reference arm reuses the learned run's baseline arm, and learned against it is all cached
            share = {"transfer-11v11": 1, "transfer-11v11-flat-dose": .5}.get(name, 0)
            add("transfer 11v11", d["games"] * share, d["cpuSeconds"] * share, d["seconds"], "11v11")
    for extra in notes.get("extraSimulations", []):
        add(extra["name"], extra["games"], 0, extra.get("seconds", 60), extra.get("env", "3v3"))
    minutes3, minutes11 = games3, seconds11 / 60
    t11 = transfer.get("transfer-11v11")
    CPU11 = round(t11["cpuSeconds"] / (t11["games"] * t11["seconds"] / 60), 3) if t11 else 2.7
    simulations = {"games": int(games3 + games11), "simulatedMinutes": round(minutes3 + minutes11, 1),
                   "decisions": int(games3 * 60 * 20 * 6 + seconds11 * 20 * 22),
                   "cpuHours": round((minutes3 * CPU3 + minutes11 * CPU11) / 3600, 2),
                   "cpuNote": f"Estimated as {CPU3} s per simulated 3v3 minute, the lower quartile of the per-game timer over the "
                              f"100 logged runs, plus {CPU11} s per simulated 11v11 minute, the transfer run's own per-game timer on a "
                              "quiet machine. The timer also ran while the laptop slept or was oversubscribed, so its raw sum is not "
                              "CPU time. The 3v3 rate is an upper estimate: the quietest runs took about 0.07 s a game.",
                   "timerHoursIncludingSleep": round(timer / 3600, 2),
                   "games3v3": int(games3), "games11v11": int(games11), "simulatedMinutes11v11": round(minutes11, 1),
                   "parts": {k: {"games": v["games"], "simulatedMinutes": round(v["simulatedMinutes"], 1)} for k, v in parts.items()}}

    def chart(spec):
        """One number per named input: what the player learned to value, in units of option score."""
        if not spec or not spec.get("modules"):
            return None
        w = spec["modules"][0]["params"]["net"]["layers"][0]["w"][0]
        return {"unit": "option score added per unit of the input. The hand-written price of a turn is 0.55 per radian",
                "label": spec["label"],
                "inputs": [{"kind": n.split(":")[0], "name": n.split(":")[1], "weight": round(v, 3), "note": NOTES[n]}
                           for n, v in zip(NAMES, w)]}

    weights = chart(frozen)
    if weights:
        weights["openPlayOnly"] = bool(frozen["modules"][0]["params"].get("openPlay"))

    def aside(name: str) -> dict:
        """A policy that was frozen, validated and then set aside. Never scored on final seeds."""
        spec, paired = load(HERE / "specs" / f"{name}.json"), load(LOGS / f"validation-{name}.json")
        return {"why": (notes.get("setAside") or {}).get(name), "spec": f"specs/{name}.json", "weights": chart(spec),
                "validation": block(paired) if paired else None}

    def contacts(path: Path):
        d = load(path)
        if not d:
            return None
        return {"opponent": d["opponent"], "split": d["split"], "seeds": d["seeds"],
                "arms": {k: {m: v for m, v in arm.items() if m != "goalList"} for k, arm in d["arms"].items()}}

    curve = []
    for path in sorted(LOGS.glob("*.centre.jsonl")):
        run = path.name.split(".")[0]
        curve += [{"run": run, "generation": row["generation"], "gdTrain": round(row["gd"], 3), "shots": row["shots"],
                   "passes": row["passes"], "goals": row["goals"],
                   **{k: row[k] for k in ("score", "bursts", "baselineBursts", "concentrated", "baselineConcentrated") if k in row}}
                  for row in lines(path)]

    out = {
        "experiment": EXPERIMENT, "branch": "utkarsh/pass-choice-value",
        "title": "Can a player learn which pass is worth playing?",
        "question": "Can a learned correction to the hand-written option scores win more 3v3 games, judged on team goals?",
        "headline": headline_from_paired(final) if final else None,
        "caveat": notes.get("caveat"),
        "whatTheGainIs": notes.get("whatTheGainIs"),
        "simulations": simulations,
        "panels": panels_from_paired(final) if final else [],
        "headToHead": head_to_head(final) if final else None,
        "final": block(final) if final else None,
        "validation": block(validation) if validation else None,
        "references": references(final) if final else None,
        "transfer": {k: block(v) for k, v in transfer.items() if v},
        "weights": weights,
        "setAside": {name: aside(name) for name in ("unconstrained", "kickoff")},
        "contacts": {path.name.removesuffix(".json"): contacts(path) for path in sorted(LOGS.glob("contacts-*.json"))},
        "selection": {path.name.removesuffix(".json"): [{k: r[k] for k in r if k not in ("w", "perSeed", "burstsPerSeed")} for r in load(path)["rows"]]
                      for path in sorted(LOGS.glob("selection-*.json"))},
        "behaviour": behaviour,
        "trainingCurve": curve,
        "ladder": {"file": "ladder.json", "entries": [{k: e[k] for k in ("id", "label", "kind", "step", "elo", "lo", "hi")}
                                                       for e in ladder["entries"]]} if ladder else None,
        "frozen": notes.get("frozen"),
        "seeds": notes.get("seeds"),
        "iterations": notes.get("iterations", []),
    }
    if final:
        f = flags(final)
        clause = {k: f["candidate"][k] <= f["baseline"][k] for k in ("contactBursts", "repeatStrikes", "concentrated")}
        clause["outside"] = max(f["candidate"]["outside"], f["baseline"]["outside"]) <= 1.5
        h = final.get("headToHead")
        out["decision"] = {"intervalsClearZero": final["verdict"] == "win",
                           "headToHeadClearsZero": bool(h) and h["gd"]["ci95"][0] > 0 and h["gd"]["boot95"][0] > 0,
                           "flagsNotHigher": clause, "flags": f,
                           "registeredRuleMet": final["verdict"] == "win" and all(clause.values())
                           and bool(h) and h["gd"]["ci95"][0] > 0 and h["gd"]["boot95"][0] > 0}
        out["headline"]["pairedVerdict"] = final["verdict"]
        if final["verdict"] == "win" and not out["decision"]["registeredRuleMet"]:
            out["headline"]["verdict"] = "null"
            out["headline"]["verdictNote"] = "Both intervals clear zero, but the registered rule also requires contact flags no higher than the baseline's."
        out["headline"]["higherIsBetter"] = True
        out["headline"]["boot95"] = [round(v, 4) for v in final["pooled"]["gd"]["boot95"]]
        out["headline"]["baselineLabel"], out["headline"]["learnedLabel"] = "Hand-written", "Learned choice"
        out["headline"]["note"] = ("Learned minus hand-written goal difference per one-minute 3v3 game against the same five held-out "
                                   "teams on the same 256 final openings, both sides.")
    (HERE / "results.json").write_text(json.dumps(out, indent=1) + "\n")
    print("wrote results.json")
    if final:
        h = out["headline"]
        print(f"headline: {h['delta']:+.3f} {h['unit']} ci95 {h['ci95']} n {h['n']} verdict {h['verdict']} sign {h['sign']}")
        for p in final["panels"]:
            s = p["diff"]["gd"]
            print(f"| {p['opponent']} | {p['games']} | {p['baseline']['gd'] / (p['games'] / 2):+.3f} | {p['candidate']['gd'] / (p['games'] / 2):+.3f} | "
                  f"{s['mean']:+.3f} | {s['ci95'][0]:+.3f} to {s['ci95'][1]:+.3f} | {s['gained']} / {s['equal']} / {s['lost']} |")
        s = final["pooled"]["gd"]
        print(f"| Pooled held-out | {sum(p['games'] for p in final['panels'])} | | | {s['mean']:+.3f} | {s['ci95'][0]:+.3f} to {s['ci95'][1]:+.3f} "
              f"(boot {s['boot95'][0]:+.3f} to {s['boot95'][1]:+.3f}) | {s['gained']} / {s['equal']} / {s['lost']} |")
        if final.get("headToHead"):
            hh = final["headToHead"]
            s = hh["gd"]
            print(f"| Head to head | {hh['games']} | | | {s['mean']:+.3f} | {s['ci95'][0]:+.3f} to {s['ci95'][1]:+.3f} | {s['gained']} / {s['equal']} / {s['lost']} | "
                  f"W-D-L {hh['wins']}-{hh['draws']}-{hh['losses']}")
        print("flags", json.dumps(flags(final)))
    print("simulations", json.dumps({k: simulations[k] for k in ("games", "simulatedMinutes", "decisions", "cpuHours")}))


if __name__ == "__main__":
    main()
