"""Audit follow-up: find the final games where a runner left the pitch furthest and run the shared replay audit on them.

The paired summary keeps only the largest `outside` flag per arm. This
replays one arm's final games (same specs, seeds and opponents, so the same
matches), lists the games with the largest excursions and audits the worst.

  python research/rl/experiments/05-offball-mappo/outside.py [learned|baseline|bestProfile]
"""
from __future__ import annotations

import json
import sys

from common import EXPERIMENT, HERE, write_json
from bridge import Bridge, job, seeds

HELD_OUT = [{"label": "compact", "profile": {"range": 5.5, "depth": .64}}, {"label": "stretched", "profile": {"range": 10, "depth": .24}},
            {"label": "intermediate", "profile": {"range": 8, "depth": .5}}, {"label": "unfamiliar", "profile": {"range": 9, "depth": .62}},
            {"label": "track-ball", "attention": "trackBall"}]
SPECS = {"learned": "final.json", "baseline": "baseline.json", "bestProfile": "best-profile.json"}


def main():
    arm = sys.argv[1] if len(sys.argv) > 1 else "learned"
    team = json.loads((HERE / "specs" / SPECS[arm]).read_text())
    jobs, index = [], []
    for opponent in HELD_OUT:
        for seed in seeds(EXPERIMENT, "final", 320, 0):
            for side in (0, 1):
                jobs.append(job("3v3", opponent if side else team, team if side else opponent, seed, seconds=60))
                index.append((opponent["label"], seed, side))
    with Bridge() as bridge:
        results = bridge.run(jobs)
        rows = sorted(({"opponent": o, "seed": s, "side": "away" if side else "home", "outside": round(r["flags"][side]["outside"], 3),
                        "opponentOutside": round(r["flags"][1 - side]["outside"], 3), "score": r["score"]}
                       for (o, s, side), r in zip(index, results)), key=lambda x: -x["outside"])
        worst = rows[:3]
        for w in worst:
            i = next(k for k, (o, s, side) in enumerate(index) if o == w["opponent"] and s == w["seed"] and ("away" if side else "home") == w["side"])
            audited = bridge.run([dict(jobs[i], audit=True)])[0]
            w["audit"] = audited["audit"]
    out_file = HERE / "evidence" / "outside.json"
    out = json.loads(out_file.read_text()) if out_file.exists() else {"experiment": EXPERIMENT, "note": "Furthest a runner of the named arm went beyond the pitch in its 3,200 final games, with the shared replay audit of the three worst games.", "arms": {}}
    out["arms"][arm] = {"games": len(jobs), "over1m": sum(r["outside"] > 1 for r in rows), "over1_5m": sum(r["outside"] > 1.5 for r in rows),
                        "mean": round(sum(r["outside"] for r in rows) / len(rows), 3), "worst": worst}
    write_json(out_file, out)
    print(arm, json.dumps(out["arms"][arm]), flush=True)


if __name__ == "__main__":
    main()
