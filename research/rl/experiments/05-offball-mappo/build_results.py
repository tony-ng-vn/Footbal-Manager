"""Assemble results.json from the committed evidence files. No simulation.

  python research/rl/experiments/05-offball-mappo/build_results.py
"""
from __future__ import annotations

import json

from common import EXPERIMENT, HERE, write_json

EVIDENCE = HERE / "evidence"


def read(name):
    path = EVIDENCE / f"{name}.json"
    return json.loads(path.read_text()) if path.exists() else None


def headline(s, measure="gd"):
    d = s["pooled"][measure]
    games = sum(p["games"] for p in s["panels"]) / 2
    base = sum(p["baselinePerGame"][measure] * p["games"] / 2 for p in s["panels"]) / games
    learned = sum(p["candidatePerGame"][measure] * p["games"] / 2 for p in s["panels"]) / games
    verdict = "win" if d["ci95"][0] > 0 and d["boot95"][0] > 0 else "loss" if d["ci95"][1] < 0 and d["boot95"][1] < 0 else "null"
    return {"metric": measure, "unit": "goals per game", "baseline": round(base, 4), "learned": round(learned, 4), "delta": d["mean"],
            "ci95": d["ci95"], "boot95": d["boot95"], "n": d["n"], "verdict": verdict,
            "sign": {"gained": d["gained"], "equal": d["equal"], "lost": d["lost"], "p": d["signP"]}}


def panels(s, measure="gd"):
    rows = [{"opponent": p["opponent"], "games": p["games"], "baseline": p["baselinePerGame"][measure], "learned": p["candidatePerGame"][measure],
             "delta": p["diff"][measure]["mean"], "ci95": p["diff"][measure]["ci95"],
             "sign": {"gained": p["diff"][measure]["gained"], "equal": p["diff"][measure]["equal"], "lost": p["diff"][measure]["lost"]},
             "flags": p["flags"]} for p in s["panels"]]
    return rows


def secondary(s):
    return {m: {"delta": s["pooled"][m]["mean"], "ci95": s["pooled"][m]["ci95"]}
            for m in ("goals", "conceded", "shots", "shotsAgainst", "direct", "passes", "turnovers", "recoveries", "possession", "territory")}


def main():
    extra = json.loads((HERE / "results.extra.json").read_text())
    final, profile = read("final-vs-baseline"), read("final-vs-profile")
    out = {"experiment": EXPERIMENT, "branch": "utkarsh/offball-mappo", "title": "Can three players learn where to stand?",
           "question": "Can multi-agent learning with shared weights improve off-ball positions so the 3v3 team wins more than the hand-written support policy?",
           "headline": headline(final), "simulations": extra["simulations"], "panels": panels(final),
           "headToHead": final.get("headToHead"), "secondary": secondary(final),
           "againstBestProfile": None if not profile else {
               "baselineArm": profile["baseline"], "headline": headline(profile), "panels": panels(profile),
               "headToHead": profile.get("headToHead"), "secondary": secondary(profile)},
           "seeds": {"final": final["seeds"]}}
    for key, value in extra.items():
        if key != "simulations":
            out[key] = value
    write_json(HERE / "results.json", out)
    print(json.dumps(out["headline"]))
    if profile:
        print(json.dumps(out["againstBestProfile"]["headline"]))


if __name__ == "__main__":
    main()
