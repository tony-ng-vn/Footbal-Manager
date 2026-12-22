"""Assemble results.json from the committed evidence. No simulation.

  research/intelligence/.venv/bin/python research/rl/experiments/03-release-timing-ppo/build_results.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from report import headline_from_paired, panels_from_paired, write_json  # noqa: E402

EVID, LOGS = HERE / "evidence", HERE / "logs"
ART = HERE.parents[3] / "artifacts/rl/03-release-timing-ppo"


def read(path):
    return json.loads(Path(path).read_text())


def lines(path):
    return [json.loads(line) for line in open(path) if line.strip()]


def measure(paired, name, per_game=True):
    """One pooled paired difference with both arms' totals per game."""
    pooled, panels = paired["pooled"][name], paired["panels"]
    games = sum(p["games"] for p in panels) / 2
    summed = name not in ("possession", "territory", "finalThird")
    scale = games if summed else len(panels)
    return {"baseline": round(sum(p["baseline"][name] for p in panels) / scale, 4),
            "learned": round(sum(p["candidate"][name] for p in panels) / scale, 4), "delta": round(pooled["mean"], 4),
            "ci95": [round(v, 4) for v in pooled["ci95"]], "boot95": [round(v, 4) for v in pooled["boot95"]],
            "gained": pooled["gained"], "equal": pooled["equal"], "lost": pooled["lost"], "n": pooled["n"]}


def flags(paired):
    out = {"candidate": {"contactBursts": 0, "repeatStrikes": 0, "concentrated": 0, "outside": 0.},
           "baseline": {"contactBursts": 0, "repeatStrikes": 0, "concentrated": 0, "outside": 0.}}
    for p in paired["panels"]:
        for arm in out:
            f = p["flags"][arm]
            for k in ("contactBursts", "repeatStrikes", "concentrated"):
                out[arm][k] += f[k]
            out[arm]["outside"] = round(max(out[arm]["outside"], f["outside"]), 3)
    return out


def head_to_head(paired):
    h = paired["headToHead"]
    return {"games": h["games"], "wins": h["wins"], "draws": h["draws"], "losses": h["losses"], "gd": round(h["gd"]["mean"], 4),
            "ci95": [round(v, 4) for v in h["gd"]["ci95"]], "boot95": [round(v, 4) for v in h["gd"]["boot95"]],
            "gained": h["gd"]["gained"], "equal": h["gd"]["equal"], "lost": h["gd"]["lost"], "flags": h["flags"]}


def summary(paired):
    return {"openings": paired["seeds"]["count"], "seeds": [paired["seeds"]["first"], paired["seeds"]["last"]], "games": paired["games"],
            "verdict": paired["verdict"], "gd": measure(paired, "gd"), "direct": measure(paired, "direct"),
            "turnovers": measure(paired, "turnovers"), "shots": measure(paired, "shots"), "passes": measure(paired, "passes"),
            "possession": measure(paired, "possession"), "panels": panels_from_paired(paired),
            "headToHead": head_to_head(paired) if paired.get("headToHead") else None, "flags": flags(paired)}


def simulations(final, validation, validation_ppo, selection, ladder, transfer):
    rows = []

    def add(name, games, seconds, players=6, extra_seconds=0.):
        rows.append({"stage": name, "games": int(games), "simulatedMinutes": round((games * seconds + extra_seconds) / 60, 1),
                     "decisions": int((games * seconds + extra_seconds) * 20 * players), "players": players})

    for name, file, horizon in (("ceiling: foresight oracle, ten seconds", "ceiling-all", 10),
                                ("ceiling: foresight oracle, three seconds", "ceiling-h3", 3),
                                ("ceiling: branches on the baseline's path", "go-all", 10),
                                ("round 2: branches on the policy's own path", "r2-explore", 10),
                                ("waits of the frozen policy", "final-waits", 10)):
        path = ART / "oracle" / f"{file}.jsonl"
        if path.exists():
            games = lines(path)
            # A branch plays at most its horizon. Fewer near the final whistle, so this is an upper bound.
            add(name, len(games), 60, extra_seconds=horizon * sum(g["branches"] for g in games))
            rows[-1]["branches"] = sum(g["branches"] for g in games)
            rows[-1]["harness"] = True
            rows[-1]["branchedDecisions"] = sum(len(g["rows"]) for g in games)
    ppo = lines(LOGS / "ppo-r1-training.jsonl")
    add("round 1: PPO rollouts", sum(r["games"] for r in ppo), 60)
    rows[-1]["recordedDecisions"] = sum(r["steps"] for r in ppo)
    es = lines(LOGS / "rule-es-training.jsonl")
    add("control: rule evolution", es[-1]["evaluations"] * 36, 60)
    arms = sum(c["games"] // 2 for c in selection["candidates"].values())
    add("selection", arms + next(iter(selection["candidates"].values()))["games"] // 2, 60)
    shared = validation["seeds"]["count"] * len(validation["panels"]) * 2
    add("validation", validation["games"] + validation_ppo["games"] - shared, 60)
    add("final", final["games"], 60)
    add("ladder (beyond selection games)", max(0, ladder["games"] - arms - 4 * selection["openings"]), 60)
    # Two real matches per scanned demo opening: 48 openings by the first version of the clip stage, then 800.
    # Plus about 80 games of harness identity checks, tests and benches.
    scans = [ART / "clips.jsonl", ART / "clips-v3.jsonl" if (ART / "clips-v3.jsonl").exists() else ART / "clips-v2.jsonl"]
    scanned = sum(len(lines(p)) for p in scans if p.exists())
    add("clip search and checks", 2 * scanned + 80, 60)
    rows[-1]["demoOpeningsScanned"] = scanned
    if transfer:
        add("transfer: 11v11 openings", transfer["games"], transfer["seconds"], players=22)
    total = {"games": sum(r["games"] for r in rows), "simulatedMinutes": round(sum(r["simulatedMinutes"] for r in rows), 1),
             "decisions": sum(r["decisions"] for r in rows)}
    # The laptop slept during the runs, so wall-clock and per-game timers are unusable. Estimate CPU time from
    # the measured cost while awake: about 0.13 s per 3v3 match-minute in the arena, 2.4 times that in the
    # branching harness (it snapshots the match every tick) and 2.7 s per 11v11 match-minute.
    arena = sum(r["simulatedMinutes"] for r in rows if r["players"] == 6 and not r.get("harness"))
    harness = sum(r["simulatedMinutes"] for r in rows if r.get("harness"))
    big = sum(r["simulatedMinutes"] for r in rows if r["players"] == 22)
    total["cpuHours"] = round((arena * .13 + harness * .13 * 2.4 + big * 2.7) / 3600, 2)
    total["cpuHoursNote"] = "Estimated from match-minutes: the laptop slept during the runs, so timers are unusable."
    total["byStage"] = rows
    return total


def ceiling_summary(ceiling, what):
    return {"what": what, "openings": ceiling["seeds"], "games": ceiling["games"],
            **{k: {f: ceiling[k][f] for f in ("baseline", "oracle", "mean", "ci95", "gained", "equal", "lost")}
               for k in ("gd", "goals", "conceded", "direct", "turnovers", "shots", "bursts")},
            "choices": ceiling["choices"], "longestWaitLooks": ceiling["longestWait"]}


def main():
    final, validation, validation_ppo = read(EVID / "final.json"), read(EVID / "validation.json"), read(EVID / "validation-ppo.json")
    selection, ceiling, ladder = read(EVID / "selection.json"), read(EVID / "ceiling.json"), read(HERE / "ladder.json")
    transfer = read(EVID / "transfer-11v11.json") if (EVID / "transfer-11v11.json").exists() else None
    waits = read(EVID / "waits.json") if (EVID / "waits.json").exists() else None
    iterations = read(HERE / "iterations.json") if (HERE / "iterations.json").exists() else []
    headline = headline_from_paired(final)
    headline["boot95"] = [round(v, 4) for v in final["pooled"]["gd"]["boot95"]]
    headline["higherIsBetter"] = True
    cv = {name: [{k: r[k] for k in ("model", "rows", "openings", "foresight", "heldOutCorrelation", "margins") if k in r} | ({"kick": r["kick"]} if "kick" in r else {})
                 for r in read(EVID / f"{name}.json")["reports"]]
          for name in ("cv-round0-full", "cv-round0-early", "cv-round2-own-path", "cv-round2-all") if (EVID / f"{name}.json").exists()}
    out = {
        "experiment": "03-release-timing-ppo", "branch": "utkarsh/release-timing-ppo",
        "title": "Pass now or wait?",
        "question": "Can a release policy trained over whole one-minute games beat always starting the kick?",
        "headline": headline,
        "secondary": {k: measure(final, k) for k in ("direct", "turnovers", "shots", "passes", "goals", "conceded", "possession")},
        "simulations": simulations(final, validation, validation_ppo, selection, ladder, transfer),
        "panels": panels_from_paired(final),
        "headToHead": head_to_head(final),
        "flags": flags(final),
        "ceiling": ceiling_summary(ceiling, "Foresight oracle: branches every release opportunity and keeps the better next ten seconds"),
        "ceiling3s": ceiling_summary(read(EVID / "ceiling-3s.json"),
                                     "The same oracle judging only the next three seconds") if (EVID / "ceiling-3s.json").exists() else None,
        "predictability": cv,
        "selection": selection,
        "validation": {"final": summary(validation), "ppo": summary(validation_ppo)},
        "transfer": summary(transfer) if transfer else None,
        "waits": waits,
        "demoScan": read(EVID / "demo-scan.json") if (EVID / "demo-scan.json").exists() else None,
        "iterations": iterations,
    }
    write_json(HERE / "results.json", out)
    print(json.dumps({"headline": headline, "games": out["simulations"]["games"]}, indent=1))


if __name__ == "__main__":
    main()
