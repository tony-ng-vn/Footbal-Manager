"""Transfer check: the 3v3 policy dropped into 11v11 without retraining.

The possession team with the learned off-ball module against the same team
without it, on five-minute openings from both sides against the held-out
low block. Small and underpowered by design: it asks whether the policy
breaks the full game, not whether it wins it.

  python research/rl/experiments/05-offball-mappo/transfer.py
"""
from __future__ import annotations

import json

from common import ARTIFACTS, EXPERIMENT, HERE, write_json
from report import cli


def main():
    final = json.loads((HERE / "specs" / "final.json").read_text())
    # The 3v3 two-number profile has no meaning in 11v11. Only the learned module moves across.
    candidate = {"label": "possession+learned", "plan": "possession", "modules": final["modules"]}
    base = {"label": "possession", "plan": "possession"}
    write_json(HERE / "specs" / "transfer-11v11.json", candidate)
    write_json(HERE / "specs" / "possession-11v11.json", base)
    raw = ARTIFACTS / "paired" / "transfer-11v11.json"
    cli("paired", "--env", "11v11", "--seconds", 300, "--candidate", HERE / "specs" / "transfer-11v11.json",
        "--baseline", HERE / "specs" / "possession-11v11.json", "--opponents", "heldout", "--experiment", EXPERIMENT,
        "--split", "validation", "--count", 10, "--offset", 9000, "--out", raw)
    p = json.loads(raw.read_text())
    keep = ("gd", "goals", "conceded", "shots", "shotsAgainst", "passes", "direct", "turnovers", "possession", "territory")
    out = {"env": "11v11", "seconds": p["seconds"], "candidate": p["candidate"], "baseline": p["baseline"], "seeds": p["seeds"],
           "games": p["games"], "cpuSeconds": round(p["cpuSeconds"], 1), "verdict": p["verdict"],
           "panels": [{"opponent": q["opponent"], "games": q["games"],
                       "candidate": {m: round(q["candidate"][m], 3) for m in keep}, "baseline": {m: round(q["baseline"][m], 3) for m in keep},
                       "diff": {m: {"mean": round(q["diff"][m]["mean"], 4), "ci95": [round(x, 4) for x in q["diff"][m]["ci95"]],
                                    "gained": q["diff"][m]["gained"], "equal": q["diff"][m]["equal"], "lost": q["diff"][m]["lost"]} for m in keep},
                       "flags": q["flags"]} for q in p["panels"]]}
    write_json(HERE / "evidence" / "transfer-11v11.json", out)
    for q in out["panels"]:
        d = q["diff"]["gd"]
        print(f"11v11 vs {q['opponent']}: gd diff {d['mean']:+.3f} [{d['ci95'][0]:+.3f}, {d['ci95'][1]:+.3f}] {d['gained']}/{d['equal']}/{d['lost']}", flush=True)


if __name__ == "__main__":
    main()
