"""Fit a single player's movement at saved 3v3 decisions. No changes to the game."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from time import monotonic

from movement import (HERE, Arena, np, balanced, flatten, restore, perturbations, gradient, save, winner)

SEEDS = (423, 424, 425)
PRACTICE = (6041000, 192)
SELECT = (6041200, 64)
VALIDATE = (6041300, 128)
CONFIRM = (6041500, 512)
BATCH, STEPS = 72, 192
KEYS = ("output", "offset")
METRICS = ("first", "strike", "direct", "all_goals")
REV = "bc7beb2fc53098e61c88e6c79121f3aac3354773"


def parent():
    return winner(json.loads((HERE / "movement.json").read_text())["pressure"])["actor"]


def load(sim, name, start, count, append=False):
    return np.array(sim.send(name=name, **{"from": start}, count=count, reset=not append), dtype=int).reshape(-1, 7)


def library(sim, name, panel):
    first, count = panel
    n = 0
    for i in range(0, count, 16):
        chunk = min(count-i, 16)
        n += len(load(sim, name, first+i, chunk, append=i != 0))
        print(name, i+chunk, "games,", n, "decisions", flush=True)
    return n


def fit(sim, base, group, seed, n_practice):
    cases, noise = np.random.default_rng(seed), np.random.default_rng([seed, 1])
    scale = np.r_[np.repeat([1., .6, .5, 1.], 16), 1., 0., 0., 1.]
    w = flatten(base, KEYS)
    best, log = {"seed": seed, "validation": -1}, []
    start = monotonic()
    for i in range(STEPS + 1):
        if i % 16 == 0:
            net = restore(base, KEYS, w)
            goals = sim.send(name="select", actors=[net])[0]
            if goals > best["validation"]:
                best.update(validation=goals, selected=i, actor=net)
            log.append([i, goals])
            print(group, seed, "step", i, "selection goals", goals, "best", best["validation"],
                  "seconds", round(monotonic()-start, 1), flush=True)
        if i == STEPS:
            break
        sigma = .022 * (1 - i / STEPS) + .005
        dirs = perturbations(noise, scale)
        actors = [restore(base, KEYS, w + sign * sigma * d) for d in dirs for sign in (1, -1)]
        if group == "match":
            ids = cases.choice(n_practice, size=BATCH, replace=False).tolist()
            goals = sim.send(name="practice", indices=ids, actors=actors)
        else:
            goals = sim.send(drills=balanced(cases, BATCH).tolist(), actors=actors)
        w += .55 * sigma * gradient(dirs, np.array(goals).reshape(-1, 2))
    return dict(best, history=log)


def paired(meta, a, b, start, count):
    # Ratio estimate over decisions. Keep correlated windows in their original game.
    delta = a[:, 2] - b[:, 2]
    if not len(delta):
        raise ValueError("No eligible shot decisions")
    rate = delta.mean()
    residuals = np.bincount(meta[:, 0]-start, weights=delta-rate, minlength=count)
    se = np.linalg.norm(residuals) * np.sqrt(count/(count-1)) / len(delta)
    def example(k):
        indices = np.flatnonzero(delta == k)
        return meta[indices[0], :2].tolist() if len(indices) else None
    return {"rescued": int((delta > 0).sum()), "lost": int((delta < 0).sum()),
            "delta_pp": round(float(100*rate), 3),
            "interval_pp": [round(float(100*(rate + k*se)), 3) for k in (-1.96, 1.96)],
            "first_rescue": example(1), "first_loss": example(-1)}


def evaluate(sim, record, panel):
    start, count = panel
    selected = {g: winner(record[g]) for g in ("match", "drill")}
    actors = {g: f["actor"] for g, f in selected.items()}
    actors["parent"] = parent()
    by_seed = {g: np.zeros(len(SEEDS), dtype=int) for g in selected}
    snapshots, outputs = [], []
    for i in range(0, count, 16):
        chunk = min(16, count-i)
        meta = load(sim, "evaluation", start+i, chunk)
        snapshots.append(meta)
        rows = np.array(sim.send(name="evaluation", detail=True, actors=list(actors.values())), dtype=int)
        outputs.append(rows)
        for j, (group, f) in enumerate(selected.items()):
            others = [a["actor"] for a in record[group] if a["seed"] != f["seed"]]
            goals = iter(sim.send(name="evaluation", actors=others))
            for k, seed in enumerate(SEEDS):
                by_seed[group][k] += int(rows[j, :, 2].sum()) if seed == f["seed"] else next(goals)
        print("evaluation", start, i+chunk, "games", sum(map(len, snapshots)), "decisions", flush=True)
    meta = np.vstack(snapshots)
    scores = dict(zip(actors, np.concatenate(outputs, axis=1), strict=True))
    scores["game"] = meta[:, 3:]
    def report(mask):
        subset = {k: r[mask] for k, r in scores.items()}
        return {
            "n": int(mask.sum()),
            "metrics": {k: dict(zip(METRICS, r.sum(0).tolist(), strict=True)) for k, r in subset.items()},
            "paired": {g: paired(meta[mask], subset["match"], subset[g], start, count)
                       for g in ("game", "parent", "drill")}
        }
    all_shots = report(np.ones(len(meta), dtype=bool))
    first = report(meta[:, 2] == 1)
    passed = all(all_shots["paired"][k]["interval_pp"][0] > 0 for k in ("game", "parent"))
    specific = (all_shots["paired"]["drill"]["interval_pp"][0] > 0 and
                int((by_seed["match"] > by_seed["drill"]).sum()) >= 2)
    return {"start": start, "games": count, "shots": all_shots, "first": first,
            "goals_by_seed": {k: v.tolist() for k,v in by_seed.items()},
            "passes": passed, "specific_advantage": bool(specific)}


def signature():
    names = ("open_play.py", "open-play.ts", "transfer.ts", "train.py", "movement.py",
             "movement.json", "pressure.py", "policy.ts", "arena.ts", "snapshot.mjs")
    return hashlib.sha256(b"".join((HERE / f).read_bytes() for f in names)).hexdigest()


def study(sim, args):
    scratch = HERE.parents[2] / "artifacts" / "finishing-004" / args.file.name
    if args.file.exists():
        raise SystemExit("Use a fresh --file for training")
    scratch.parent.mkdir(parents=True, exist_ok=True)
    if args.resume:
        record = json.loads(scratch.read_text())
        if record["revision"] != REV or record["method"] != signature():
            raise SystemExit("Resume requires the original study")
    else:
        if scratch.exists():
            raise SystemExit("Resume the existing study or use a new --file")
        record = {"revision": REV, "method": signature(), "match": [], "drill": []}
    n = library(sim, "practice", PRACTICE)
    record["practice_count"] = n
    record["select_count"] = library(sim, "select", SELECT)
    base = parent()
    for seed in SEEDS:
        for group in ("match", "drill"):
            if any(f["seed"] == seed for f in record[group]):
                continue
            record[group].append(fit(sim, base, group, seed, n))
            tmp = scratch.with_suffix(".partial")
            tmp.write_text(json.dumps(record, allow_nan=False))
            tmp.replace(scratch)
    record["validation"] = evaluate(sim, record, VALIDATE)
    save(args.file, record)
    print("Validation", json.dumps(record["validation"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("train", "verify", "confirm"))
    parser.add_argument("--file", type=Path, default=HERE / "open-play.json")
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    if hasattr(os, "nice"):
        os.nice(19)
    os.environ["FINISHING_REV"] = REV
    with Arena("open-play.ts", pinned=True) as sim:
        if args.mode == "train":
            study(sim, args)
            return
        record = json.loads(args.file.read_text())
        if args.mode == "verify":
            if evaluate(sim, record, VALIDATE) != record["validation"]:
                raise SystemExit("Different open-play validation outcomes")
            print("Open-play validation reproduced.")
        else:
            if not record["validation"]["passes"]:
                raise SystemExit("Kept confirmation closed after validation")
            print("Confirmation", json.dumps(evaluate(sim, record, CONFIRM)))


if __name__ == "__main__":
    main()
