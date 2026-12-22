"""Evolution on the coach's plan for the possession side against the frozen pressing side.

Fitness (registered): shot difference + 2 x goal difference per fifteen-minute
opening, averaged over both ends and over the generation's training openings.
Every candidate of a generation plays the same fresh openings.

  python train.py --run r1 --space numbers --generations 6 --population 8 --openings 3
  python train.py --run r2 --space front --start runs/r1/centre.json ...

The run state lives under artifacts (resumable). The small training log and
every generation's centre are copied to runs/<run>/ in this folder.
"""
from __future__ import annotations

import argparse
import json

import numpy as np

from lab import EXPERIMENT, HERE, INTENSITY, NUMBERS, OUT, REFERENCE, Lab, mean_of, seeds, versus

from es import evolve  # noqa: E402  (lab.py put research/rl/train on the path)

P = REFERENCE["possession"]
ROLE = {r["number"]: r for r in P["roles"]}

# name, start, step scale (one sigma at sigma=1), low, high
SPACES = {
    # The five plan numbers.
    "numbers": [
        ("width", P["width"], .12, .55, 1.3), ("line", P["line"], 2.5, -6., 10.), ("press", P["press"], .15, 0., 1.),
        ("direct", P["direct"], .2, 0., 1.), ("support", P["support"], 1.5, -4., 6.),
    ],
}
# The five numbers plus mirrored in-possession anchors of the front five
# (fractions of half the pitch length and half the width).
SPACES["front"] = SPACES["numbers"] + [
    ("wingX", ROLE[7]["attack"][0], .08, .15, .8), ("wingY", ROLE[7]["attack"][1], .12, .1, .92),
    ("eightX", ROLE[8]["attack"][0], .08, .0, .7), ("eightY", ROLE[8]["attack"][1], .1, .05, .7),
    ("nineX", ROLE[9]["attack"][0], .08, .2, .8),
]
# The same plus the defensive anchors of the front five, which set the
# shape the attack starts from when the ball is won.
SPACES["shape"] = SPACES["front"] + [
    ("wingDX", ROLE[7]["defend"][0], .08, -.4, .3), ("wingDY", ROLE[7]["defend"][1], .1, .2, .8),
    ("eightDX", ROLE[8]["defend"][0], .08, -.4, .2), ("eightDY", ROLE[8]["defend"][1], .08, .05, .6),
    ("nineDX", ROLE[9]["defend"][0], .08, -.2, .4),
]


def to_spec(space: str, x, label: str, extra: dict | None = None) -> dict:
    """A TeamSpec from a parameter vector. `extra` holds fixed role changes such as duties."""
    names = [s[0] for s in SPACES[space]]
    value = dict(zip(names, [float(t) for t in x]))
    spec: dict = {"label": label, "plan": "possession", "planValues": {k: round(value[k], 4) for k in NUMBERS}}
    roles: dict = json.loads(json.dumps(extra or {}))

    def anchor(shirt: int, field: str, ax: float, ay: float):
        roles.setdefault(str(shirt), {})[field] = [round(ax, 4), round(ay, 4)]

    if "wingX" in value:
        for shirt, side in ((7, 1), (11, -1)):
            anchor(shirt, "attack", value["wingX"], side * value["wingY"])
        for shirt, side in ((8, 1), (10, -1)):
            anchor(shirt, "attack", value["eightX"], side * value["eightY"])
        anchor(9, "attack", value["nineX"], 0.)
    if "wingDX" in value:
        for shirt, side in ((7, 1), (11, -1)):
            anchor(shirt, "defend", value["wingDX"], side * value["wingDY"])
        for shirt, side in ((8, 1), (10, -1)):
            anchor(shirt, "defend", value["eightDX"], side * value["eightDY"])
        anchor(9, "defend", value["nineDX"], 0.)
    if roles:
        spec["roles"] = roles
    return spec


def start_vector(space: str, start: dict | None) -> np.ndarray:
    x = np.array([s[1] for s in SPACES[space]], dtype=float)
    if start:
        for i, s in enumerate(SPACES[space]):
            if s[0] in start:
                x[i] = start[s[0]]
    return x


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--space", default="numbers", choices=list(SPACES))
    ap.add_argument("--generations", type=int, default=6)
    ap.add_argument("--population", type=int, default=8)
    ap.add_argument("--openings", type=int, default=3)
    ap.add_argument("--sigma", type=float, default=1.)
    ap.add_argument("--decay", type=float, default=.9)
    ap.add_argument("--method", default="cem")
    ap.add_argument("--elite", type=float, default=.34)
    ap.add_argument("--lr", type=float, default=1., help="step multiplier for method es")
    ap.add_argument("--offset", type=int, default=10_000, help="first training seed offset for this run")
    ap.add_argument("--start", help="JSON file of named start values (a previous centre)")
    ap.add_argument("--extra", help="JSON file of fixed role changes, e.g. duties")
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    space = SPACES[args.space]
    names = [s[0] for s in space]
    extra = json.loads(open(args.extra).read()) if args.extra else None
    x0 = start_vector(args.space, json.loads(open(args.start).read()) if args.start else None)
    folder = HERE / "runs" / args.run
    folder.mkdir(parents=True, exist_ok=True)
    detail = folder / "candidates.jsonl"

    with Lab(f"train-{args.run}") as lab:
        def fitness(candidates, generation):
            openings = seeds(EXPERIMENT, "train", args.openings, args.offset + args.openings * generation)
            specs = [to_spec(args.space, x, f"g{generation}-c{i}", extra) for i, x in enumerate(candidates)]
            rows = versus(lab, specs, [INTENSITY], openings)
            scores = [mean_of(r[0], "fitness") for r in rows]
            with detail.open("a") as f:
                for i, (x, r) in enumerate(zip(candidates, rows)):
                    f.write(json.dumps({"generation": generation, "candidate": i, "seeds": [openings[0], openings[-1]],
                                        "x": [round(float(t), 4) for t in x], "fitness": round(scores[i], 4),
                                        **{m: round(mean_of(r[0], m), 4) for m in ("shots", "shotsAgainst", "goals", "conceded", "territory", "possession")}}) + "\n")
            return scores

        run = evolve(fitness, x0, out=OUT / "es" / args.run, generations=args.generations, population=args.population,
                     sigma=args.sigma, method=args.method, elite=args.elite, lr=args.lr, sigma_decay=args.decay,
                     scale=[s[2] for s in space], bounds=([s[3] for s in space], [s[4] for s in space]), seed=args.seed,
                     log=lambda text: print(text, flush=True))
        print(f"fresh games {lab.fresh} cached {lab.cached}", flush=True)

    # Centres: generation g's centre is what generation g was sampled around. The last entry is the final centre.
    centres = [row["x"] for row in run["history"]] + [run["x"].tolist()]
    (folder / "training.jsonl").write_text("".join(json.dumps(row) + "\n" for row in run["history"]))
    (folder / "centres.json").write_text(json.dumps({"space": args.space, "names": names, "extra": extra, "centres": [
        {"generation": g, **dict(zip(names, [round(float(t), 4) for t in x]))} for g, x in enumerate(centres)]}, indent=1) + "\n")
    (folder / "centre.json").write_text(json.dumps(dict(zip(names, [round(float(t), 4) for t in centres[-1]])), indent=1) + "\n")
    print("final centre", dict(zip(names, [round(float(t), 3) for t in centres[-1]])))


if __name__ == "__main__":
    main()
