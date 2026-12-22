"""Freeze the chosen policy, write the ladder config and assemble results.json. Runs no matches.

  python finalize.py freeze --spec specs/r1-016.json
  python finalize.py freeze --spec specs/r2-024.json --name second
  python finalize.py ladder --r1 4 8 12 16 20 24 --r2 4 8 12 16 20 24 --final r1-016
  python finalize.py results
"""
from __future__ import annotations

import argparse
import json
import statistics
from pathlib import Path

from common import ARTIFACTS, EXPERIMENT, HERE, REPO
from report import headline_from_paired, panels_from_paired, write_json

R1_UPDATES = 24


def read(path):
    return json.loads(Path(path).read_text())


def freeze(args):
    """`final` is the policy chosen by the registered rule. `second` is a declared secondary, scored on the same seeds."""
    spec = read(HERE / args.spec)
    spec["label"] = "learned-gaze" if args.name == "final" else "learned-gaze-round-2"
    write_json(HERE / f"specs/{args.name}.json", spec)
    write_json(HERE / f"specs/{args.name}11.json", {**spec, "plan": "possession"})
    write_json(HERE / ("weights.json" if args.name == "final" else "weights-second.json"),
               {"from": args.spec, "net": spec["modules"][0]["params"]["net"]})
    print("froze", args.spec, "as", args.name)


def ladder(args):
    entries = [
        {"id": "torso", "label": "Torso vision (baseline)", "kind": "baseline", "step": 0, "spec": "specs/baseline.json"},
        {"id": "track-ball", "label": "Ball tracking", "kind": "opponent", "step": 0, "spec": "specs/track-ball.json"},
        {"id": "perfect-vision", "label": "Perfect vision (research ceiling, not playable)", "kind": "opponent", "step": 0,
         "spec": "specs/perfect.json"},
    ]
    for run, picks, base in (("r1", args.r1, 0), ("r2", args.r2, R1_UPDATES)):
        for it in picks:
            name = f"{run}-{it:03d}"
            last = name == args.final
            label = f"Update {base + it}" + (", goals only" if run == "r2" else "") + (" (frozen)" if last else "")
            entries.append({"id": name, "label": label, "kind": "final" if last else "checkpoint", "step": base + it,
                            "spec": f"specs/{name}.json"})
    write_json(HERE / "ladder.config.json", {
        "experiment": EXPERIMENT, "title": "Learned gaze: Elo by PPO update",
        "env": "3v3", "xLabel": "PPO update", "mode": "anchored", "seconds": 60, "entries": entries,
        "seeds": {"experiment": EXPERIMENT, "split": "selection", "count": 32, "offset": 1000}})
    print("ladder entries", len(entries))


def cache_totals():
    """Every evaluation match is one file in the worktree's cache. `ms` is the wall time a worker spent on the match,
    which includes any time the machine slept in the middle of it. `awake` caps each match at five times the median
    time per simulated minute of its environment, which removes those gaps."""
    rows = {"3v3": [], "11v11": []}
    for path in (REPO / "artifacts/rl/cache").glob("*/*.json"):
        try:
            r = read(path)
        except (OSError, ValueError):
            continue
        rows[r["env"]].append((r["seconds"] / 60, r["ms"] / 1000))
    out = {}
    for env, games in rows.items():
        rate = statistics.median(s / m for m, s in games) if games else 0.
        out[env] = {"games": len(games), "minutes": sum(m for m, _ in games), "logged": sum(s for _, s in games),
                    "awake": sum(min(s, 5 * rate * m) for m, s in games), "medianSecondsPerMinute": round(rate, 3)}
    return out


KEYS = ("gd", "goals", "conceded", "shots", "shotsAgainst", "passes", "direct", "turnovers", "possession", "territory")


def pooled(paired, keys=KEYS):
    p = paired["pooled"]
    return {k: {"delta": round(p[k]["mean"], 4), "ci95": [round(v, 4) for v in p[k]["ci95"]],
                "boot95": [round(v, 4) for v in p[k]["boot95"]], "gained": p[k]["gained"], "equal": p[k]["equal"],
                "lost": p[k]["lost"], "n": p[k]["n"]} for k in keys}


def flag_totals(paired):
    out = {}
    for arm in ("candidate", "baseline"):
        rows = [panel["flags"][arm] for panel in paired["panels"]]
        out[arm] = {"contactBursts": sum(r["contactBursts"] for r in rows), "repeatStrikes": sum(r["repeatStrikes"] for r in rows),
                    "concentrated": sum(r["concentrated"] for r in rows), "outside": round(max(r["outside"] for r in rows), 2)}
    return out


def summary(p):
    out = {"candidate": p["candidate"], "baseline": p["baseline"], "env": p["env"], "seconds": p["seconds"], "seeds": p["seeds"],
           "games": p["games"], "opponents": [x["opponent"] for x in p["panels"]], "verdict": p["verdict"],
           "pooled": pooled(p), "flags": flag_totals(p)}
    if p.get("headToHead"):
        h = p["headToHead"]
        out["headToHead"] = {"games": h["games"], "wins": h["wins"], "draws": h["draws"], "losses": h["losses"],
                             "gd": {"delta": round(h["gd"]["mean"], 4), "ci95": [round(v, 4) for v in h["gd"]["ci95"]]},
                             "flags": h["flags"]}
    return out


def results(args):
    R = HERE / "results"
    final = read(R / "final-3v3.json")
    extra = read(HERE / "results-extra.json") if (HERE / "results-extra.json").exists() else {}
    cache = cache_totals()
    training = extra.get("training", {})
    players = {"3v3": 6, "11v11": 22}
    split = {"evaluation": {"games": 0, "simulatedMinutes": 0., "decisions": 0, "cpuHours": 0., "workerHoursLogged": 0.},
             "training": {"games": 0, "simulatedMinutes": 0., "decisions": 0, "cpuHours": 0., "workerHoursLogged": 0.}}
    by_env = {"3v3": 0, "11v11": 0}

    def add(part, env, games, minutes, awake, logged):
        t = split[part]
        t["games"] += games
        t["simulatedMinutes"] += minutes
        t["decisions"] += int(minutes * 60 * 20 * players[env])
        t["cpuHours"] += awake / 3600
        t["workerHoursLogged"] += logged / 3600
        by_env[env] += games

    for env, c in cache.items():
        add("evaluation", env, c["games"], c["minutes"], c["awake"], c["logged"])
    for t in training.values():
        add(t.get("part", "training"), t["env"], t["games"], t["games"] * t["seconds"] / 60, t["awakeSeconds"], t["workerSeconds"])
    for t in split.values():
        t.update(simulatedMinutes=round(t["simulatedMinutes"], 1), cpuHours=round(t["cpuHours"], 2),
                 workerHoursLogged=round(t["workerHoursLogged"], 2))
    total = {k: round(sum(t[k] for t in split.values()), 2) for k in ("games", "simulatedMinutes", "decisions", "cpuHours",
                                                                       "workerHoursLogged")}
    head = headline_from_paired(final, "gd", "goals per game")
    out = {
        "experiment": EXPERIMENT, "branch": "utkarsh/learned-gaze",
        "title": "Can a player learn where to look?",
        "question": "Does a gaze policy trained inside whole games on team results beat torso vision, and where does sight matter?",
        "headline": head,
        "simulations": {"games": int(total["games"]), "simulatedMinutes": total["simulatedMinutes"], "decisions": int(total["decisions"]),
                        "cpuHours": total["cpuHours"], "workerHoursLogged": total["workerHoursLogged"],
                        "games3v3": by_env["3v3"], "games11v11": by_env["11v11"], "split": split,
                        "note": "cpuHours is worker time with sleep gaps removed: each match is capped at five times the median "
                                "time per simulated minute of its environment. workerHoursLogged is the raw sum, most of it a "
                                "laptop asleep in the middle of a match."},
        "panels": panels_from_paired(final, "gd"),
        "headToHead": {k: final["headToHead"][k] for k in ("games", "wins", "draws", "losses")} if final.get("headToHead") else None,
        "final3v3": summary(final),
    }
    for key, name in (("secondaryFinal3v3", "final-3v3-second.json"), ("finalVsBallTracking", "final-3v3-vs-track-ball.json"),
                      ("validation", "validation-3v3.json"), ("secondaryValidation", "validation-3v3-second.json"),
                      ("ceiling3v3", "ceiling-3v3-perfect.json"), ("ceiling11v11", "ceiling-11v11-perfect.json"),
                      ("torsoOnly11v11", "ceiling-11v11-torso.json"), ("ruleDev11v11", "dev-11v11-rule-both.json"),
                      ("round1Dev11v11", "dev-11v11-r1.json"), ("final11v11Learned", "final-11v11-learned.json"),
                      ("final11v11Secondary", "final-11v11-second.json"), ("final11v11Rule", "final-11v11-rule-both11.json"),
                      ("final11v11Torso", "final-11v11-torso11.json")):
        if (R / name).exists():
            out[key] = summary(read(R / name))
    for key, name in (("selectionRound1", "selection-r1.json"), ("selectionRound2", "selection-r2.json"),
                      ("selectionEvolution", "selection-es1.json")):
        if (R / name).exists():
            out[key] = [{"checkpoint": r["checkpoint"], "gd": r["gd"], "direct": r["direct"]} for r in read(R / name)["rows"]]
    out.update({k: v for k, v in extra.items() if k != "training"})
    out["training"] = training
    write_json(HERE / "results.json", out)
    print(json.dumps(out["headline"]), json.dumps(out["simulations"]))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="command", required=True)
    f = sub.add_parser("freeze")
    f.add_argument("--spec", required=True)
    f.add_argument("--name", default="final", choices=["final", "second"])
    f.set_defaults(run=freeze)
    lad = sub.add_parser("ladder")
    lad.add_argument("--r1", type=int, nargs="*", default=[])
    lad.add_argument("--r2", type=int, nargs="*", default=[])
    lad.add_argument("--final", required=True)
    lad.set_defaults(run=ladder)
    r = sub.add_parser("results")
    r.set_defaults(run=results)
    args = ap.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
