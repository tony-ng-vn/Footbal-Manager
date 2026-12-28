"""One lever at a time: does each DNA gene change outcomes?

Each setting moves one gene away from the hand-written default and plays the
hand-written team on the same development openings from both sides. The
mirror match (hand-written against itself) on those openings is the
reference for style measures. A gene whose every setting leaves goal
difference and every style measure inside noise is dead and is dropped.

  python research/rl/experiments/08-selfplay-league/levers.py [--seeds 100]
"""

import argparse

from common import *  # noqa: F403

SETTINGS = {
    "range": [4.5, 5.5, 8.5, 10, 11.5],
    "depth": [.15, .25, .6, .8],
    "push": [-3, 2, 4, 7],
    "width": [-.4, .3, .6, .9],
    "line": [-5, -2.5, 2.5, 5],
    "shoot": [-6, -3, 3, 6, 10],
    "pass": [-2, -1, 1, 2],
    "direct": [-.4, .2, .5, 1],
    "wait": [.3, .6, 1.2],
    "space": [.5, 2.5],  # judged against wait 0.6 at the default space
    "press": [3, 6, 10, 15],
    "gaze": [1],
}
MEASURES = ["goals", "conceded", "shots", "passes", "direct", "turnovers", "possession", "territory"]


def rows(results, sides):
    out = []
    for r, s in zip(results, sides):
        mine, theirs = r["metrics"][s], r["metrics"][1 - s]
        out.append([mine["goals"], theirs["goals"], mine["shots"], mine["passes"], mine["direct"], mine["turnovers"],
                    mine["possession"], mine["territory"]])
    return np.array(out, dtype=float)


def main():
    guard()
    parser = argparse.ArgumentParser()
    parser.add_argument("--seeds", type=int, default=100)
    parser.add_argument("--offset", type=int, default=48_000_000)
    parser.add_argument("--out", default=str(HERE / "levers.json"))
    args = parser.parse_args()
    dev = seeds(EXPERIMENT, "train", args.seeds, args.offset)
    out = {"seeds": {"split": "train (development)", "first": dev[0], "last": dev[-1], "count": len(dev)},
           "opponent": "hand-written", "measures": MEASURES, "settings": []}
    with Bridge() as bridge, Meter(bridge, "levers"):
        mirror = versus(bridge, BASELINE, BASELINE, dev, reuse_fixed=True)
        base = rows(mirror["results"], mirror["sides"])
        out["baseline"] = {m: round(float(v), 3) for m, v in zip(MEASURES, base.mean(0))}

        def test(gene, value, dna, reference=base, note=None):
            r = versus(bridge, team(f"{gene}={value}", dna), BASELINE, dev, reuse_fixed=True)
            mine = rows(r["results"], r["sides"])
            # Paired by opening: average the two sides, then compare with the reference on the same opening.
            diff = (mine - reference).reshape(len(dev), 2, -1).mean(1)
            z = diff.mean(0) / np.maximum(diff.std(0, ddof=1) / np.sqrt(len(dev)), 1e-9)
            row = {"gene": gene, "value": value, "gd": r["gd"]["mean"], "ci95": r["gd"]["ci95"],
                   "gained": r["gd"]["gained"], "lost": r["gd"]["lost"], "wdl": [r["wins"], r["draws"], r["losses"]],
                   "delta": {m: round(float(v), 3) for m, v in zip(MEASURES, diff.mean(0))},
                   "z": {m: round(float(v), 2) for m, v in zip(MEASURES, z)},
                   "zGd": round(r["gd"]["mean"] / max(r["gd"]["se"], 1e-9), 2), "flags": r["flags"]["us"]}
            if note:
                row["note"] = note
            out["settings"].append(row)
            print(f"{gene:>6} {value:>6}  gd {row['gd']:+.3f} [{row['ci95'][0]:+.2f}, {row['ci95'][1]:+.2f}]  "
                  + " ".join(f"{m} {row['delta'][m]:+.2f}({row['z'][m]:+.1f})" for m in MEASURES), flush=True)
            write_json(args.out, out)
            return mine

        for gene, values in SETTINGS.items():
            if gene == "space":
                reference = test("wait", .6, with_genes(wait=.6), note="reference for space")
                for value in values:
                    test(gene, value, with_genes(wait=.6, space=value), reference, "against wait 0.6 at the default space")
                continue
            for value in values:
                test(gene, value, with_genes(**{gene: value}))
        out["flagsBaseline"] = mirror["flags"]["us"]
        out["games"] = bridge.games

    # A gene is live when some setting moves goal difference or a style measure beyond three standard errors.
    verdicts = {}
    for gene in SETTINGS:
        mine = [s for s in out["settings"] if s["gene"] == gene and s.get("note") != "reference for space"]
        strongest = max(max(abs(s["zGd"]), *(abs(v) for v in s["z"].values())) for s in mine)
        best = max(mine, key=lambda s: s["gd"])
        verdicts[gene] = {"live": bool(strongest > 3), "strongestZ": round(strongest, 1), "bestValue": best["value"],
                          "bestGd": best["gd"], "bestCi95": best["ci95"], "movesGoals": bool(max(abs(s["zGd"]) for s in mine) > 3)}
    out["verdicts"] = verdicts
    write_json(args.out, out)
    for gene, v in verdicts.items():
        print(gene, v)


if __name__ == "__main__":
    main()
