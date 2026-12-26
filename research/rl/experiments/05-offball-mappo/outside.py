"""Find the largest excursions and replay the worst three games with the full audit.

  python outside.py learned --paired path/to/raw-final-vs-baseline.json

Omit --paired to simulate an older panel without saved fixtures.
"""

import argparse
import json

from common import EXPERIMENT, HERE, write_json
from bridge import Bridge, indexed_jobs, seeds
from report import HELD_OUT, saved_panel

SPECS = {"learned": "final.json", "baseline": "baseline.json", "bestProfile": "best-profile.json"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("arm", nargs="?", choices=SPECS, default="learned")
    parser.add_argument("--paired", help="raw paired output with --fixtures")
    args = parser.parse_args()
    arm = args.arm
    team = json.loads((HERE / "specs" / SPECS[arm]).read_text())
    openings = seeds(EXPERIMENT, "final", 320)
    jobs, fixtures = indexed_jobs("3v3", [team], HELD_OUT, openings, seconds=60)
    with Bridge() as bridge:
        if args.paired:
            baseline = "bestProfile" if arm == "bestProfile" else "baseline"
            candidate, reference = [json.loads((HERE / "specs" / SPECS[name]).read_text())
                                    for name in ("learned", baseline)]
            saved = saved_panel(args.paired, candidate, reference, openings)
            results = [saved[o, seed, side, int(arm != "learned")] for _, o, seed, side in fixtures]
        else:
            results = bridge.run(jobs)
        distances = [r["flags"][side]["outside"] for (_, _, _, side), r in zip(fixtures, results, strict=True)]
        worst = []
        for i in sorted(range(len(jobs)), key=distances.__getitem__, reverse=True)[:3]:
            _, o, seed, side = fixtures[i]
            audited = bridge.run([dict(jobs[i], audit=True)])[0]
            if any(audited[key] != results[i][key] for key in ("score", "flags")):
                raise ValueError(f"Audit replay disagrees with scored fixture {fixtures[i]}")
            worst.append({"opponent": HELD_OUT[o]["label"], "seed": seed, "side": "away" if side else "home",
                          "outside": round(distances[i], 3), "score": audited["score"], "audit": audited["audit"],
                          "opponentOutside": round(audited["flags"][1 - side]["outside"], 3)})
    out_file = HERE / "evidence" / "outside.json"
    out = json.loads(out_file.read_text()) if out_file.exists() else {"experiment": EXPERIMENT, "note": "Furthest a runner of the named arm went beyond the pitch in its 3,200 final games, with the shared replay audit of the three worst games.", "arms": {}}
    out["arms"][arm] = {"games": len(jobs), "over1m": sum(d > 1 for d in distances), "over1_5m": sum(d > 1.5 for d in distances),
                        "mean": round(sum(distances) / len(distances), 3), "worst": worst}
    write_json(out_file, out)
    print(arm, json.dumps(out["arms"][arm]), flush=True)


if __name__ == "__main__":
    main()
