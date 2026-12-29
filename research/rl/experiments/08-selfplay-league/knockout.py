"""Which genes carry a team's gain, and which carry its contact flags?

The one-lever test in reverse. One gene at a time is put back to its
hand-written default, and the result plays the hand-written team and the
intact team on the same openings from both sides. A gene whose knock-out
loses goals carries the gain. A gene whose knock-out brings the contact
bursts back to the hand-written level carries the flags.

  python research/rl/experiments/08-selfplay-league/knockout.py --team specs/main-g040.json --tag g040
"""

import argparse

from common import *  # noqa: F403


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--team", required=True, help="spec.json relative to this folder")
    p.add_argument("--tag", required=True)
    p.add_argument("--split", default="validation", choices=["validation"])
    p.add_argument("--count", type=int, default=32)
    p.add_argument("--offset", type=int, default=1000)
    a = p.parse_args()
    spec = read_json(HERE / a.team)
    dna = dna_of(spec)
    openings = seeds(EXPERIMENT, a.split, a.count, a.offset)
    default = to_dna(DEFAULT)
    variants = [("intact", dna)] + [(g, {**dna, g: default[g]}) for g in searched_genes() if abs(dna[g] - default[g]) > 1e-9]
    out = {"experiment": EXPERIMENT, "team": a.team, "dna": dna, "seeds": {"split": a.split, "first": openings[0], "count": len(openings)},
           "gamesPerRow": 4 * len(openings),
           "note": "Each row puts one gene back to its default. `vsHandWritten` and `vsIntact` are goal difference per game from the row's side. "
                   "`bursts` are contact bursts per game for the row's team and for the hand-written team in the same games.",
           "rows": []}
    with Bridge() as bridge, Meter(bridge, "knockout", tag=a.tag):
        for name, d in variants:
            us = team(name, d)
            hand = versus(bridge, us, BASELINE, openings, reuse_fixed=True)
            row = {"knockedOut": name, "value": dna.get(name), "default": default.get(name),
                   "vsHandWritten": {k: hand["gd"][k] for k in ("mean", "ci95", "gained", "equal", "lost")},
                   "bursts": hand["flags"]["us"]["contactBursts"], "burstsHandWritten": hand["flags"]["them"]["contactBursts"],
                   "shots": hand["mine"]["shots"], "passes": hand["mine"]["passes"], "possession": hand["mine"]["possession"]}
            if name != "intact":
                intact = versus(bridge, us, team("intact", dna), openings, reuse_fixed=True)
                row["vsIntact"] = {k: intact["gd"][k] for k in ("mean", "ci95", "gained", "equal", "lost")}
            out["rows"].append(row)
            write_json(HERE / "evidence" / f"knockout-{a.tag}.json", out)
            print(f"{name:>8} vs hand-written {row['vsHandWritten']['mean']:+.3f} {row['vsHandWritten']['ci95']} "
                  f"bursts {row['bursts']:.2f} (hand-written {row['burstsHandWritten']:.2f}) shots {row['shots']:.2f} "
                  + (f"vs intact {row['vsIntact']['mean']:+.3f} {row['vsIntact']['ci95']}" if "vsIntact" in row else ""), flush=True)


if __name__ == "__main__":
    main()
