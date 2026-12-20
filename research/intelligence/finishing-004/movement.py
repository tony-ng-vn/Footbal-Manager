"""Compare individual motor learning with and without pressure on matched starts."""
import argparse
import json
import os
from pathlib import Path
from time import monotonic

from pressure import HERE, Arena, np, paired, run, starts, summarize, winner

SEEDS, VALIDATE, TEST, CONFIRM = (420, 421, 422), 4082000, 4082219, 4082220
STEPS, DIRECTIONS, BATCH = 180, 8, 72


def inherited():
    base = winner(json.loads((HERE / "speed.json").read_text())["fits"])["actor"]
    weights = winner(json.loads((HERE / "pressure.json").read_text())["fixed"])["forecast"]
    return dict(base, forecast=weights)


def balanced(rng, n, central=False):
    assert n % 3 == 0
    return np.vstack([starts(rng, n // 3, speed, central)
                      for speed in (None, (1.6, 2.5), (2.55, 3.))])


def flatten(model, keys):
    return np.concatenate([np.ravel(model[k]) for k in keys])


def restore(base, keys, flat):
    model = dict(base)
    for key in keys:
        shape = np.shape(base[key])
        size = np.prod(shape)
        model[key] = flat[:size].reshape(shape).tolist()
        flat = flat[size:]
    if len(flat):
        raise ValueError("Incorrect parameter count")
    return model


def gradient(directions, scores):
    # Ranks only select directions. The +/- contrast estimates the slope
    # from physical outcomes on matched trials, with no action labels.
    top = np.argsort(-scores.max(1), kind="stable")[:len(directions)//2]
    selected = scores[top]
    delta = selected[:, 0] - selected[:, 1]
    return delta @ directions[top] / (len(top) * max(selected.std(), 1.))


def perturbations(gen, scale, n=DIRECTIONS):
    return gen.standard_normal((n, len(scale))) * scale


def fit(sim, base, validation, seed, pressure):
    start = monotonic()
    cases = np.random.default_rng(seed)
    noise = np.random.default_rng([seed, 1])
    keys = ("output", "offset")
    w = flatten(base, keys)
    # Steering and heading biases cancel exactly under left-right reflection.
    scale = np.r_[np.repeat([1., .6, .5, 1.], 16), 1., 0., 0., 1.]
    best = {"seed": seed, "validation": -1}
    log = []
    group = "pressure" if pressure else "solo"
    for step in range(STEPS + 1):
        if step % 15 == 0:
            net = restore(base, keys, w)
            counts = run(sim, validation, net)[:, 0].reshape(3, -1).sum(1).astype(int).tolist()
            log.append([step, *counts])
            if sum(counts) > best["validation"]:
                best.update(validation=sum(counts), selected=step, actor=net)
            print(group, seed, step, "validation", counts, "best", best["validation"],
                  "seconds", round(monotonic()-start, 1), flush=True)
        if step == STEPS:
            break
        x = balanced(cases, BATCH)
        if not pressure:
            x = x[:, :7]
        sigma = .022 * (1 - step / STEPS) + .005
        directions = perturbations(noise, scale)
        scores = np.array([[run(sim, x, restore(base, keys, w + sign * sigma * d))[:, 0].sum()
                            for sign in (1, -1)] for d in directions])
        w += .55 * sigma * gradient(directions, scores)
    return dict(best, history=log)


def panels(seed):
    gen = np.random.default_rng(seed)
    league = balanced(gen, 1536)
    yield "duels", league
    yield "same_starts_alone", league[:, :7]
    yield "central", balanced(gen, 768, central=True)
    yield "new_speed", starts(gen, 768, (3.05, 3.5))
    angle = balanced(gen, 768)
    angle[:, 3:5] *= 1.75
    yield "wider_approach", angle


def evaluate(sim, record):
    nets = {k: winner(record[k])["actor"] for k in ("solo", "pressure")}
    nets["inherited"] = inherited()
    result = {}
    for name, x in panels(record["test_seed"]):
        rows = {key: run(sim, x, net, detail=True) for key, net in nets.items()}
        metrics = {k: summarize(v) for k, v in rows.items()}
        entry = {"n": len(x), "metrics": metrics}
        for k in ("inherited", "solo"):
            entry["vs_" + k] = paired(rows["pressure"], rows[k], 1)
        if name == "duels":
            entry["by_band"] = {k: v[:, 0].reshape(3, -1).sum(1).astype(int).tolist() for k,v in rows.items()}
            for group in ("solo", "pressure"):
                counts = []
                for trial in record[group]:
                    direct = run(sim, x, trial["actor"])[:, 0]
                    if trial == winner(record[group]) and not np.array_equal(direct, rows[group][:,0]):
                        raise AssertionError("Early closure changed a result")
                    counts.append(int(direct.sum()))
                entry[group + "_by_seed"] = counts
            wins = sum(a > b for a,b in zip(entry["pressure_by_seed"],entry["solo_by_seed"], strict=True))
            entry["pressure_benefit"] = bool(wins >= 2 and entry["vs_solo"]["interval_pp"][0] > 0
                                              and entry["vs_inherited"]["interval_pp"][0] > 0)
        result[name] = entry
        print(name, "direct /", len(x), {k: v["direct"] for k,v in metrics.items()}, flush=True)
    return result


def save(path, data):
    payload = json.dumps(data, allow_nan=False, separators=(",", ":"))
    with path.open("x") as out:
        out.write(payload + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("train", "verify", "confirm"))
    parser.add_argument("--file", type=Path, default=HERE / "movement.json")
    parser.add_argument("--test-seed", type=int, default=TEST)
    args = parser.parse_args()
    if hasattr(os, "nice"):
        os.nice(19)
    with Arena() as sim:
        if args.mode == "confirm":
            record = json.loads(args.file.read_text())
            if record["test_seed"] != TEST or not record["evaluation"]["duels"]["pressure_benefit"]:
                raise SystemExit("The reserved model did not pass independent validation")
            result = evaluate(sim, dict(record, test_seed=CONFIRM))
            print("Fresh test", CONFIRM, json.dumps(result["duels"], allow_nan=False))
            return
        if args.mode == "verify":
            record = json.loads(args.file.read_text())
            if evaluate(sim, record) != record["evaluation"]:
                raise SystemExit("Movement results changed")
            print("All movement counts reproduced.")
            return
        if args.file.exists() or args.test_seed in (*SEEDS, VALIDATE, CONFIRM, 4091999, 983):
            parser.error("Use a new output file and a test seed separate from practice and validation")
        validation = balanced(np.random.default_rng(VALIDATE), 768)
        base = inherited()
        record = {"test_seed": args.test_seed}
        for group in ("pressure", "solo"):
            record[group] = [fit(sim, base, validation, seed, group == "pressure") for seed in SEEDS]
        record["evaluation"] = evaluate(sim, record)
        save(args.file, record)


if __name__ == "__main__":
    main()
