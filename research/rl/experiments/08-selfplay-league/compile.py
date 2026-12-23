"""Build results.json and dna.generations.json from the committed evidence. Plays no games.

  python research/rl/experiments/08-selfplay-league/compile.py --final-tag final --final-id main-g012
"""
from __future__ import annotations

import argparse
import statistics

from common import *  # noqa: F403


def simulations():
    """Totals from the ledger.

    A `paired` or ladder call reports every job including cached ones, so the
    last call per tag counts once. The per-game timer also ran while the
    laptop was suspended, so CPU time is estimated from undisturbed batches:
    games times the lower-quartile cost per game of the league generations.
    More than half of round 2's generations ran through a sleep, so the
    median is not undisturbed. The fastest generations cost 0.09 to 0.13 s.
    """
    rows = [json.loads(line) for line in LEDGER.read_text().splitlines()]
    last = {}
    plain = []
    for r in rows:
        if r.get("cumulative") or r.get("tag"):
            last[(r["phase"], r.get("tag", ""))] = r
        else:
            plain.append(r)
    counted = plain + list(last.values())
    per_game = statistics.quantiles([r["cpuSeconds"] / r["games"] for r in rows if r["phase"] == "league" and r["games"]], n=4)[0]
    phases = {}
    for r in counted:
        key = r["phase"].split("-")[0] if r["phase"].startswith(("paired", "adapt", "exploitability")) else r["phase"]
        p = phases.setdefault(key, {"games": 0, "simulatedMinutes": 0., "timerSeconds": 0.})
        p["games"] += r["games"]
        p["simulatedMinutes"] += r["games"] * r["seconds"] / 60
        p["timerSeconds"] += r["cpuSeconds"]
    games = sum(p["games"] for p in phases.values())
    minutes = sum(p["simulatedMinutes"] for p in phases.values())
    training = sum(p["simulatedMinutes"] for k, p in phases.items() if k in ("league", "league-exploiter", "adapt", "exploitability", "levers"))
    # The 11v11 transfer games have 22 players and cost about 2.7 s per simulated minute (research/rl/README.md: 22 times real time).
    full = sum(p["simulatedMinutes"] for k, p in phases.items() if k.startswith("transfer"))
    small = minutes - full
    return {"games": int(games), "simulatedMinutes": round(minutes, 1), "decisions": int(small * 60 * 20 * 6 + full * 60 * 20 * 22),
            "cpuHours": round((small * per_game + full * 2.7) / 3600, 2),
            "cpuNote": f"Estimated as simulated 3v3 minutes times {per_game:.3f} s, the lower-quartile cost of a one-minute game over the "
                       "league generations, plus 2.7 s per simulated 11v11 minute. The per-game timer also counted time the laptop was "
                       "asleep, so its raw sum is not CPU time and the median generation is not undisturbed.",
            "timerHoursIncludingSuspend": round(sum(p["timerSeconds"] for p in phases.values()) / 3600, 2),
            "byPhase": {k: {"games": int(p["games"]), "simulatedMinutes": round(p["simulatedMinutes"], 1)} for k, p in sorted(phases.items())},
            "note": "adapt and exploitability include their scoring games. Minutes spent searching (levers, league, exploiters, coach): "
                    f"{training:.0f}."}


def panel_rows(result, measure="gd"):
    out = []
    for p in result["panels"]:
        d = p["diff"][measure]
        n = p["games"] / 2
        out.append({"opponent": p["opponent"], "games": p["games"], "baseline": round(p["baseline"][measure] / n, 4),
                    "learned": round(p["candidate"][measure] / n, 4), "delta": round(d["mean"], 4), "ci95": [round(v, 4) for v in d["ci95"]],
                    "boot95": [round(v, 4) for v in d["boot95"]], "gained": d["gained"], "equal": d["equal"], "lost": d["lost"],
                    "flags": p["flags"]})
    return out


def pooled(result, measure="gd"):
    d = result["pooled"][measure]
    return {"delta": round(d["mean"], 4), "ci95": [round(v, 4) for v in d["ci95"]], "boot95": [round(v, 4) for v in d["boot95"]],
            "n": d["n"], "gained": d["gained"], "equal": d["equal"], "lost": d["lost"], "verdict": result["verdict"]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--final-tag", default="final")
    p.add_argument("--final-id", default=None, help="default: the member ladder.json marks as final")
    a = p.parse_args()
    a.final_id = a.final_id or read_json(HERE / "ladder.json")["final"]["id"]

    # DNA over generations: the centre after every generation, with the frozen checkpoints marked.
    rows = [json.loads(line) for line in (HERE / "logs" / "league.jsonl").read_text().splitlines()]
    write_json(HERE / "dna.generations.json", {
        "experiment": EXPERIMENT, "genes": [{k: g[k] for k in ("name", "default", "lo", "hi", "unit", "what")} for g in GENES],
        "note": "Generation 0 is the hand-written team. Each row is the main team's DNA after that generation's step. "
                "`fitness` is the centre's mean goal difference against that generation's opponents, on fresh openings, so it is not comparable across generations.",
        "final": a.final_id,
        "generations": [{"generation": 0, "round": 0, "dna": to_dna(DEFAULT)}] + [
            {"generation": r["generation"], "round": r["round"], "dna": r["dna"], "fitness": r["centre"], "opponents": r["opponents"],
             **({"frozen": r["frozen"]} if "frozen" in r else {})} for r in rows]})

    ev = HERE / "evidence"
    head = read_json(ev / f"{a.final_tag}.head.json")["headToHead"]
    panel = read_json(ev / f"{a.final_tag}.panel.json")
    styles = read_json(ev / f"{a.final_tag}.styles.json")
    gd_ = head["gd"]
    win = gd_["ci95"][0] > 0 and gd_["boot95"][0] > 0
    loss = gd_["ci95"][1] < 0 and gd_["boot95"][1] < 0
    ladder = read_json(HERE / "ladder.json")
    by_id = {e["id"]: e for e in ladder["entries"]}
    results = {
        "experiment": EXPERIMENT, "branch": "utkarsh/selfplay-league",
        "title": "A self-play league, then adapting when the opponent changes",
        "question": "Does a league of past selves and exploiters climb a ladder and stay ahead of styles it never met, and can a team adapt mid-game?",
        "headline": {"metric": "gd", "unit": "goals per game", "baseline": 0., "learned": round(gd_["mean"], 4), "delta": round(gd_["mean"], 4),
                     "ci95": [round(v, 4) for v in gd_["ci95"]], "boot95": [round(v, 4) for v in gd_["boot95"]], "n": gd_["n"],
                     "verdict": "win" if win else "loss" if loss else "null",
                     "sign": {"gained": gd_["gained"], "equal": gd_["equal"], "lost": gd_["lost"], "p": gd_["signP"]},
                     "note": "Final main team against the hand-written team head to head on final openings, sides swapped. "
                             "The hand-written team against itself is zero by symmetry."},
        "final": {"id": a.final_id, "spec": "specs/final.json", "dna": dna_of(read_json(SPECS / "final.json")),
                  "elo": by_id[a.final_id]["elo"], "eloInterval": [by_id[a.final_id]["lo"], by_id[a.final_id]["hi"]]},
        "headToHead": {"games": head["games"], "wins": head["wins"], "draws": head["draws"], "losses": head["losses"],
                       "goalsFor": round(head["candidate"]["goals"] / head["games"], 3),
                       "goalsAgainst": round(head["candidate"]["conceded"] / head["games"], 3), "flags": head["flags"]},
        "simulations": simulations(),
        "panels": panel_rows(panel) + panel_rows(styles),
        "pooled": {"heldOutProfiles": pooled(panel), "heldOutStyles": pooled(styles)},
        "ladder": {"file": "ladder.json", "anchor": "hand-written at 1000", "seeds": ladder["seeds"], "games": ladder["games"],
                   "mainByGeneration": [{"generation": e["step"], "id": e["id"], "elo": e["elo"], "lo": e["lo"], "hi": e["hi"]}
                                        for e in sorted(ladder["entries"], key=lambda e: e["step"]) if e["kind"] in ("baseline", "checkpoint", "final")],
                   "others": [{"id": e["id"], "generation": e["step"], "elo": e["elo"], "lo": e["lo"], "hi": e["hi"]}
                              for e in ladder["entries"] if e["kind"] == "opponent"]},
    }
    if (HERE / "transfer.json").exists():
        t = read_json(HERE / "transfer.json")
        results["transfer"] = {"env": "11v11", "seconds": t["seconds"], "genes": t["genes"], "seeds": t["seeds"],
                               "headToHead": {k: t["headToHead"][k] for k in ("games", "gd", "wdl", "verdict", "perGame")},
                               "heldOut": [{k: r[k] for k in ("opponent", "games", "gd")} for r in t["heldOut"]],
                               "heldOutVerdict": t["heldOutVerdict"]}
    if (ev / "knockout-final.json").exists():
        k = read_json(ev / "knockout-final.json")
        results["knockout"] = {"file": "evidence/knockout-final.json", "gamesPerRow": k["gamesPerRow"], "seeds": k["seeds"],
                               "rows": [{"gene": r["knockedOut"], "value": r["value"], "vsHandWritten": r["vsHandWritten"]["mean"],
                                         "vsIntact": r.get("vsIntact", {}).get("mean"), "vsIntactCi95": r.get("vsIntact", {}).get("ci95"),
                                         "bursts": r["bursts"], "burstsHandWritten": r["burstsHandWritten"], "shots": r["shots"],
                                         "passes": r["passes"]} for r in k["rows"]]}
    for name, key in (("exploitability.json", "exploitability"), ("adapt.json", "adaptation"), ("audit.json", "audit")):
        if (HERE / name).exists():
            data = read_json(HERE / name)
            if key == "exploitability":
                results[key] = {"budget": data["budget"], "scoring": data["scoring"],
                                "targets": [{k: t[k] for k in ("target", "gd", "verdict", "wdl", "goals", "start", "dna")} for t in data["targets"]]}
            elif key == "adaptation":
                results[key] = {k: data[k] for k in ("seeds", "pairs", "games", "styles", "bestFixedOnTraining", "bestFixedInHindsight",
                                                      "coachMinusBestFixed", "verdict", "coachMinusHindsight")}
                results[key]["arms"] = {k: v["gd"] for k, v in data["arms"].items()}
                if (HERE / "adapt.styles.json").exists():
                    results[key]["roomOnLeagueOpponents"] = read_json(HERE / "adapt.styles.json")["room"]
            else:
                mine = next((m for m in data["members"] if m["id"] == a.final_id), None)
                results[key] = {"rule": data["rule"], "seeds": data["seeds"], "mirror": data["mirror"],
                                "suspect": [m["id"] for m in data["members"] if m["suspect"]], "members": len(data["members"]),
                                "removed": [m["id"] for m in read_json(HERE / "league.json")["members"] if m.get("removed")],
                                "final": mine and {k: mine[k] for k in ("flags", "handWrittenSameGames", "auditErrorsPerGame", "goals", "bursts",
                                                                         "burstsHandWritten") if k in mine}}
    if (HERE / "crosstable.json").exists():
        table = read_json(HERE / "crosstable.json")
        results["nonTransitivity"] = {"file": "crosstable.json", "gamesPerPair": table["gamesPerPair"], "cycles": len(table["cycles"]),
                                      "strongestCycle": table["cycles"][0] if table["cycles"] else None, "upsets": table["upsets"][:5]}
    if (HERE / "iterations.json").exists():
        results["iterations"] = read_json(HERE / "iterations.json")
    write_json(HERE / "results.json", results)
    print(json.dumps({k: results[k] for k in ("headline", "final", "headToHead", "simulations")}, indent=1))


if __name__ == "__main__":
    main()
