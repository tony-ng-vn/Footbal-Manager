"""Paired evaluation through the shared `paired` command, with a compact printout.

Candidate and baseline arm meet each held-out opponent on the same openings
from both sides. Results are cached by the shared tools, so a rerun resumes.

  python research/rl/experiments/05-offball-mappo/evaluate.py --candidate specs/final.json --split validation --count 96 --name val-r1
  python research/rl/experiments/05-offball-mappo/evaluate.py --candidate specs/final.json --baseline specs/best-profile.json --split final --count 320 --name final-vs-profile --keep
"""
from __future__ import annotations

import argparse
import json

from common import ARTIFACTS, EXPERIMENT, HERE, write_json
from report import cli

SHOWN = ("gd", "goals", "conceded", "shots", "shotsAgainst", "direct", "passes", "turnovers", "recoveries", "possession", "territory")


def summary(paired: dict) -> dict:
    """The part of a `paired` output worth committing: every panel, the pooled row and the head to head."""
    def diff(d):
        return {m: {"mean": round(d[m]["mean"], 4), "ci95": [round(x, 4) for x in d[m]["ci95"]], "boot95": [round(x, 4) for x in d[m]["boot95"]],
                    "n": d[m]["n"], "gained": d[m]["gained"], "equal": d[m]["equal"], "lost": d[m]["lost"], "signP": round(d[m]["signP"], 4)}
                for m in SHOWN}
    out = {"candidate": paired["candidate"], "baseline": paired["baseline"], "seeds": paired["seeds"], "games": paired["games"],
           "cpuSeconds": round(paired["cpuSeconds"], 1), "verdict": paired["verdict"], "panels": [], "pooled": diff(paired["pooled"])}
    for p in paired["panels"]:
        per = p["games"] / 2
        out["panels"].append({"opponent": p["opponent"], "games": p["games"],
                              "candidatePerGame": {m: round(p["candidate"][m] / (1 if m in ("possession", "territory") else per), 4) for m in SHOWN},
                              "baselinePerGame": {m: round(p["baseline"][m] / (1 if m in ("possession", "territory") else per), 4) for m in SHOWN},
                              "diff": diff(p["diff"]), "flags": p["flags"]})
    h = paired.get("headToHead")
    if h:
        g = h["gd"]
        out["headToHead"] = {"games": h["games"], "wins": h["wins"], "draws": h["draws"], "losses": h["losses"],
                             "goals": h["candidate"]["goals"], "conceded": h["candidate"]["conceded"],
                             "gd": {"mean": round(g["mean"], 4), "ci95": [round(x, 4) for x in g["ci95"]], "boot95": [round(x, 4) for x in g["boot95"]],
                                    "n": g["n"], "gained": g["gained"], "equal": g["equal"], "lost": g["lost"]}, "flags": h["flags"]}
    return out


def show(s: dict):
    print(f"{s['candidate']} against {s['baseline']}, seeds {s['seeds']['first']}..{s['seeds']['last']} ({s['seeds']['count']}), {s['games']} games")
    for p in s["panels"]:
        d = p["diff"]["gd"]
        print(f"  {p['opponent']:>13}: gd/game {p['baselinePerGame']['gd']:+.3f} -> {p['candidatePerGame']['gd']:+.3f}  diff {d['mean']:+.3f} "
              f"[{d['ci95'][0]:+.3f}, {d['ci95'][1]:+.3f}]  {d['gained']}/{d['equal']}/{d['lost']}  bursts {p['flags']['baseline']['contactBursts']}"
              f"->{p['flags']['candidate']['contactBursts']}")
    for m in SHOWN:
        d = s["pooled"][m]
        print(f"  pooled {m:>12}: {d['mean']:+.4f} [{d['ci95'][0]:+.4f}, {d['ci95'][1]:+.4f}] boot [{d['boot95'][0]:+.4f}, {d['boot95'][1]:+.4f}] "
              f"{d['gained']}/{d['equal']}/{d['lost']}")
    if "headToHead" in s:
        h = s["headToHead"]
        print(f"  head to head: W{h['wins']} D{h['draws']} L{h['losses']}, goals {h['goals']}-{h['conceded']}, gd/opening {h['gd']['mean']:+.3f} "
              f"[{h['gd']['ci95'][0]:+.3f}, {h['gd']['ci95'][1]:+.3f}] {h['gd']['gained']}/{h['gd']['equal']}/{h['gd']['lost']}")
    print("  verdict:", s["verdict"], flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--candidate", required=True)
    p.add_argument("--baseline", default=str(HERE / "specs" / "baseline.json"))
    p.add_argument("--opponents", default="heldout")
    p.add_argument("--split", default="validation")
    p.add_argument("--count", type=int, default=96)
    p.add_argument("--offset", type=int, default=0)
    p.add_argument("--name", required=True)
    p.add_argument("--keep", action="store_true", help="also write the summary into the experiment folder under evidence/")
    a = p.parse_args()
    raw = ARTIFACTS / "paired" / f"{a.name}.json"
    cli("paired", "--candidate", a.candidate, "--baseline", a.baseline, "--opponents", a.opponents, "--experiment", EXPERIMENT,
        "--split", a.split, "--count", a.count, "--offset", a.offset, "--head-to-head", "--fixtures", "--out", raw)
    s = summary(json.loads(raw.read_text()))
    s["split"] = a.split
    show(s)
    if a.keep:
        write_json(HERE / "evidence" / f"{a.name}.json", s)


if __name__ == "__main__":
    main()
