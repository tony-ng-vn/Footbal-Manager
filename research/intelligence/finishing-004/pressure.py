"""Learn a small ball forecast on top of a frozen finishing player. CPU only."""
import argparse
import json
import os
from pathlib import Path
from time import monotonic

from train import Arena, HERE, np, openings, paired, winner

SEEDS = (417, 418, 419)
VAL_SEED, TEST_SEED = 4080000, 4080219
METRICS = ("direct", "attacker_first", "attacker_struck", "defender_first", "strike_before_defender",
           "defender_touched", "all_goals")


def starts(rng, n, speed=None, central=False):
    x = openings(rng, n, 3)
    if speed:
        x[:, 6] = np.copysign(rng.uniform(*speed, n), x[:, 6])
    dx = rng.uniform(.85, 3.35, n)
    dy = rng.uniform(*( (0., 1.2) if central else (1.3, 4.4) ), n) * rng.choice([-1, 1], n)
    return np.column_stack((x, dx, dy))


def mixed(rng, n):
    return np.vstack([starts(rng, n // 2), starts(rng, n // 2, (1.6, 2.5))])


def panels(seed, n=384):
    rng = np.random.default_rng(seed)
    yield "wide", starts(rng, n)
    fast = starts(rng, n, (1.6, 2.5))
    yield "fast", fast
    yield "faster", starts(rng, n, (2.55, 3.))
    yield "central", starts(rng, n, (1.6, 2.5), central=True)
    yield "same_fast_alone", fast[:, :7]


def run(sim, x, net, interval=2, detail=False):
    options = dict(interval=interval, detail=detail, stopAtChallenge=not detail)
    return np.asarray(sim.send(starts=x.tolist(), mode="net" if net else "rule",
                               actor=net, options=options, seconds=4.8))


def fit(sim, base, seed, size, validation):
    # An independent stream for search keeps training starts matched across arms.
    cases, search = np.random.default_rng(seed), np.random.default_rng([seed, 1])
    incumbent = np.zeros(size)
    score = int(run(sim, validation, base)[:, 0].sum())
    best = {"seed": seed, "round": 0, "forecast": incumbent.tolist(), "validation": score}
    log = []
    for i in range(8):
        x = mixed(cases, 64)
        if i == 0:
            candidates = np.zeros((9, size))
            candidates[:, 0] = np.linspace(0, .8, 9)
        else:
            # Antithetic candidates and the previous best use the same starts.
            sigma = np.linspace(.1, .0125, 7)[i - 1]
            delta = search.standard_normal((4, size)) * sigma / np.sqrt(size)
            candidates = np.vstack([incumbent, center + delta, center - delta])
            if size == 1:
                candidates = candidates.clip(0, .8)
        goals = [int(run(sim, x, dict(base, forecast=w.tolist()))[:, 0].sum()) for w in candidates]
        elite = candidates[np.argsort(-np.array(goals), kind="stable")[:3]]
        incumbent, center = elite[0], elite.mean(0)
        forecast = incumbent.tolist()
        count = int(run(sim, validation, dict(base, forecast=forecast))[:, 0].sum())
        log.append([i+1, max(goals), count, forecast])
        if count > best["validation"]:
            best.update(round=i+1, forecast=forecast, validation=count)
    print(f"seed {seed}, {size} weights | selected round {best['round']}, {best['validation']}/{len(validation)}")
    return dict(best, history=log)


def train(sim, base, test_seed):
    rng = np.random.default_rng(VAL_SEED)
    validation = mixed(rng, 256)
    record = {"test_seed": test_seed}
    for name, size in (("fixed", 1), ("adaptive", 5)):
        record[name] = [fit(sim, base, seed, size, validation) for seed in SEEDS]
    return record


def summarize(rows):
    counts = dict(zip(METRICS, rows[:, :-1].sum(0).astype(int).tolist(), strict=True))
    if counts["direct"] > min(counts["attacker_first"], counts["all_goals"]):
        raise AssertionError("Impossible direct goal count")
    return counts


def evaluate(sim, base, record):
    selected = {name: winner(record[name]) for name in ("fixed", "adaptive")}
    variants = {k: dict(base, forecast=v["forecast"]) for k, v in selected.items()}
    report = {}
    for key, x in panels(record["test_seed"]):
        runs = {"original_5hz": run(sim, x, base, 4, True), "game": run(sim, x, None, 1, True),
                "no_forecast": run(sim, x, base, detail=True)}
        for name, actor in variants.items():
            runs[name] = run(sim, x, actor, detail=True)
        row = {"n": len(x), "metrics": {name: summarize(a) for name, a in runs.items()}}
        for a, b in (("adaptive", "no_forecast"), ("fixed", "no_forecast"),
                     ("adaptive", "fixed"), ("adaptive", "game")):
            row[f"{a}_vs_{b}"] = paired(runs[a], runs[b], 1)
        if key == "fast":
            for name in variants:
                # Exact speedup check. Stopping at the first defensive contact
                # during training must preserve the primary outcome.
                goals = {}
                for f in record[name]:
                    direct = run(sim, x, dict(base, forecast=f["forecast"]))[:, 0]
                    goals[str(f["seed"])] = int(direct.sum())
                    if f == selected[name] and not np.array_equal(direct, runs[name][:, 0]):
                        raise AssertionError("Early stop changed primary outcome")
                row[name + "_by_seed"] = goals
        report[key] = row
        print(key, "direct goals /", len(x), {k: v["direct"] for k, v in row["metrics"].items()})
    fast = report["fast"]
    improved = sum(z > fast["metrics"]["no_forecast"]["direct"] for z in fast["adaptive_by_seed"].values())
    signal = fast["adaptive_vs_no_forecast"]["interval_pp"][0] > 0 and improved >= 2
    prefer = signal and fast["adaptive_vs_fixed"]["interval_pp"][0] > 0
    return {"panels": report, "adaptive_signal": bool(signal), "prefer_adaptive": bool(prefer)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["train", "verify"])
    parser.add_argument("--file", type=Path, default=HERE / "pressure.json")
    parser.add_argument("--test-seed", type=int, default=TEST_SEED)
    args = parser.parse_args()
    if hasattr(os, "nice"):
        os.nice(15)
    base = winner(json.loads((HERE / "speed.json").read_text())["fits"])["actor"]
    start = monotonic()
    with Arena() as sim:
        if args.mode == "verify":
            record = json.loads(args.file.read_text())
            if evaluate(sim, base, record) != record["evaluation"]:
                raise SystemExit("Mismatch with archived study")
            print("All pressure outcomes reproduced.")
            return
        if args.file.exists() or args.test_seed in (*SEEDS, VAL_SEED, 191717):
            parser.error("Use a fresh --file and a test seed separate from practice and validation")
        record = train(sim, base, args.test_seed)
        record["evaluation"] = evaluate(sim, base, record)
        payload = json.dumps(record, allow_nan=False, indent=2)
        with args.file.open("x") as f:
            f.write(payload + "\n")
    print("Saved", args.file.name, "in", round(monotonic()-start, 1), "s")


if __name__ == "__main__":
    main()
