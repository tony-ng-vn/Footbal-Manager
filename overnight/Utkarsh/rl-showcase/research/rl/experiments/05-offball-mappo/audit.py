"""Exploit audit: the shared 3v3 replay audit and the physical flags, arm by arm.

The hand-written team, the best two-number profile and the frozen policy each
meet two held-out opponents on the same validation openings from both sides.
Reports audit errors and warnings, the contact flags, and the openings where
the learned team gained or lost the most, for inspection.

  python research/rl/experiments/05-offball-mappo/audit.py
"""
from __future__ import annotations

import json
from collections import Counter

from common import EXPERIMENT, HERE, write_json
from bridge import Bridge, job, seeds

OPPONENTS = [{"label": "compact", "profile": {"range": 5.5, "depth": .64}}, {"label": "stretched", "profile": {"range": 10, "depth": .24}}]


def main():
    arms = {"baseline": json.loads((HERE / "specs" / "baseline.json").read_text()),
            "bestProfile": json.loads((HERE / "specs" / "best-profile.json").read_text()),
            "learned": json.loads((HERE / "specs" / "final.json").read_text())}
    seed_list = seeds(EXPERIMENT, "validation", 40, 0)
    jobs, index = [], []
    for name, team in arms.items():
        for opponent in OPPONENTS:
            for seed in seed_list:
                for side in (0, 1):
                    jobs.append(job("3v3", opponent if side else team, team if side else opponent, seed, seconds=60, audit=True))
                    index.append((name, opponent["label"], seed, side))
    with Bridge() as bridge:
        results = bridge.run(jobs)
    out = {"experiment": EXPERIMENT, "seeds": [seed_list[0], seed_list[-1]], "opponents": [o["label"] for o in OPPONENTS],
           "gamesPerArm": len(jobs) // len(arms), "arms": {}}
    gd = {name: {} for name in arms}
    for name in arms:
        errors, warnings, games_with_error = Counter(), Counter(), 0
        flags = Counter()
        outside = 0.
        contacts = 0
        for (arm, opponent, seed, side), r in zip(index, results):
            if arm != name:
                continue
            errors.update(r["audit"]["errors"])
            warnings.update(r["audit"]["warnings"])
            games_with_error += bool(r["audit"]["errors"])
            f, m = r["flags"][side], r["metrics"][side]
            flags["contactBursts"] += f["contactBursts"]
            flags["repeatStrikes"] += f["repeatStrikes"]
            flags["concentrated"] += len(f["concentrated"])
            outside = max(outside, f["outside"])
            contacts += m["touches"] + m["strikes"]
            gd[name][(opponent, seed)] = gd[name].get((opponent, seed), 0) + (r["score"][side] - r["score"][1 - side]) / 2
        out["arms"][name] = {"auditErrors": dict(errors), "gamesWithAuditError": games_with_error, "auditWarnings": dict(warnings),
                             "contactBursts": flags["contactBursts"], "repeatStrikes": flags["repeatStrikes"],
                             "concentrated": flags["concentrated"], "furthestOutside": round(outside, 2), "ballContacts": contacts,
                             "burstsPer100Contacts": round(100 * flags["contactBursts"] / max(1, contacts), 2)}
    diffs = sorted(((gd["learned"][k] - gd["baseline"][k], k) for k in gd["learned"]), reverse=True)
    out["mostGained"] = [{"opponent": k[0], "seed": k[1], "diff": d} for d, k in diffs[:5]]
    out["mostLost"] = [{"opponent": k[0], "seed": k[1], "diff": d} for d, k in diffs[-5:]]
    write_json(HERE / "evidence" / "audit.json", out)
    for name, a in out["arms"].items():
        print(name, a, flush=True)
    print("gained", out["mostGained"], "lost", out["mostLost"], flush=True)


if __name__ == "__main__":
    main()
