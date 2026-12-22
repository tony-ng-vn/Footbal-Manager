"""A self-play league over team DNA, with prioritized fictitious self-play.

Each generation the main team takes one evolution step against opponents
drawn from the league: its latest frozen self plus members drawn with a
weight that grows the more often they beat it. Every few generations the
main team is frozen into the league, and now and then a fresh exploiter is
trained only to beat the current main team and added too.

State is saved after every generation, so the same command continues a run.

  python research/rl/experiments/08-selfplay-league/league.py --generations 30
"""
from __future__ import annotations

import argparse
import time

from common import *  # noqa: F403

# RL08_SANDBOX redirects every output to a scratch folder for a plumbing check.
HOME = Path(os.environ["RL08_SANDBOX"]) if os.environ.get("RL08_SANDBOX") else HERE
STATE = (HOME if HOME != HERE else OUT) / "league" / "state.json"
LEAGUE = HOME / "league.json"
LOG = HOME / "logs" / "league.jsonl"
EXPLOITER_LOG = HOME / "logs" / "exploiters.jsonl"
SPEC_DIR = HOME / "specs"
CLIP = 3  # goals: one rout should not outweigh three narrow results


def centered_ranks(f):
    ranks = np.empty(len(f))
    ranks[np.argsort(f, kind="stable")] = np.arange(len(f))
    return ranks / (len(f) - 1) - .5


def perturb(x, rng, population, sigma, spread):
    eps = rng.standard_normal((population // 2, len(x)))
    return eps, [x] + [np.clip(x + s * sigma * spread * e, LOW, HIGH) for e in eps for s in (1, -1)]


def step(x, eps, scores, sigma, spread, lr):
    """Antithetic evolution step with centred ranks, as train/es.py."""
    u = centered_ranks(np.asarray(scores[1:], dtype=float)).reshape(-1, 2)
    return np.clip(x + lr * sigma * spread * ((u[:, 0] - u[:, 1])[:, None] * eps).mean(0), LOW, HIGH)


def meet(bridge, candidates, opponents, seed_list):
    """Every candidate against every opponent on the same openings from both sides.

    Returns goal difference [candidate, opponent, game] from the candidate's side.
    """
    jobs = [job("3v3", o if side else c, c if side else o, seed, seconds=60)
            for c in candidates for o in opponents for seed in seed_list for side in (0, 1)]
    results = bridge.run(jobs)
    diff = np.array([gd(r, i % 2) for i, r in enumerate(results)], dtype=float)
    return diff.reshape(len(candidates), len(opponents), 2 * len(seed_list))


def fitness(diff):
    return np.clip(diff, -CLIP, CLIP).mean(axis=(1, 2))


def score(diff):
    """Share of points: a win is 1, a draw one half."""
    return float(((diff > 0) + .5 * (diff == 0)).mean())


def exploit(bridge, target, starts, mask, *, generations, population, n_seeds, offset, rng, screen_seeds=16, sigma=1., lr=1.,
            label="exploiter", log=print):
    """Train a fresh team only to beat `target`. Fixed budget: screen the starts, then evolve the best."""
    screen = seeds(EXPERIMENT, "train", screen_seeds, offset)
    first = meet(bridge, [team(f"start-{i}", to_dna(s["x"])) for i, s in enumerate(starts)], [target], screen)
    means = first.mean(axis=(1, 2))
    best = int(np.argmax(means))
    log(f"{label}: starts " + ", ".join(f"{s['id']} {m:+.2f}" for s, m in zip(starts, means)) + f" -> {starts[best]['id']}")
    x = np.array(starts[best]["x"], dtype=float)
    spread = SCALE * mask
    history = [{"generation": 0, "start": starts[best]["id"], "screen": {s["id"]: round(float(m), 3) for s, m in zip(starts, means)},
                "dna": to_dna(x)}]
    for g in range(generations):
        eps, candidates = perturb(x, rng, population, sigma, spread)
        diff = meet(bridge, [team(f"{label}-{i}", to_dna(c)) for i, c in enumerate(candidates)], [target],
                    seeds(EXPERIMENT, "train", n_seeds, offset + 100 + g * n_seeds))
        f = fitness(diff)
        x = step(x, eps, f, sigma, spread, lr)
        history.append({"generation": g + 1, "centre": round(float(f[0]), 3), "mean": round(float(f[1:].mean()), 3), "dna": to_dna(x)})
        log(f"{label}: gen {g + 1}/{generations} centre {f[0]:+.3f} mean {f[1:].mean():+.3f}")
    return x, history


def load_styles():
    styles = read_json(HERE / "styles.json")
    return [{"id": s["id"], "label": s["label"], "x": to_vector(with_genes(**s["genes"])).tolist()} for s in styles["league"]]


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--generations", type=int, required=True, help="total generations to reach")
    p.add_argument("--genes", default="", help="comma-separated genes to search. Default: every gene not marked dropped")
    p.add_argument("--population", type=int, default=16)
    p.add_argument("--opponents", type=int, default=4)
    p.add_argument("--seeds", type=int, default=4, help="openings per opponent per generation, each from both sides")
    p.add_argument("--sigma", type=float, default=1.)
    p.add_argument("--lr", type=float, default=1.)
    p.add_argument("--freeze-every", type=int, default=4)
    p.add_argument("--exploit-every", type=int, default=12)
    p.add_argument("--exploit-generations", type=int, default=8)
    p.add_argument("--exploit-seeds", type=int, default=6, help="openings per exploiter candidate per generation")
    p.add_argument("--screen-seeds", type=int, default=16, help="openings to screen each exploiter start")
    p.add_argument("--round", type=int, default=1, help="improvement round, recorded in the log")
    p.add_argument("--sampling", default="pfsp", choices=["pfsp", "uniform"])
    p.add_argument("--stop-at", type=float, default=0, help="stop after this many minutes of wall clock, 0 for none")
    a = p.parse_args()
    # Search every gene the lever test found live, except switches, which have no slope to follow.
    names = [n for n in a.genes.split(",") if n] or searched_genes()
    mask = gene_mask(names)
    spread = SCALE * mask
    started = time.monotonic()

    LOG.parent.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(8)
    if STATE.exists():
        state = read_json(STATE)
        rng.bit_generator.state = state["rng"]
        league = read_json(LEAGUE)
        print(f"resuming at generation {state['generation']} with {len(league['members'])} league members", flush=True)
    else:
        # Generation 0 of the main team is the hand-written team itself, so the anchor doubles as its first frozen self.
        write_json(SPEC_DIR / "baseline.json", BASELINE)
        members = [{"id": "baseline", "label": "Hand-written", "kind": "baseline", "role": "anchor", "step": 0, "spec": "specs/baseline.json", "p": .5}]
        for s in load_styles():
            write_json(SPEC_DIR / f"{s['id']}.json", team(s["label"], to_dna(s["x"])))
            members.append({"id": s["id"], "label": s["label"], "kind": "opponent", "role": "seed", "step": 0,
                            "spec": f"specs/{s['id']}.json", "p": .5})
        league = {"experiment": EXPERIMENT, "note": "Every league member. `p` is the main team's running share of points against it.",
                  "members": members}
        state = {"generation": 0, "x": DEFAULT.tolist(), "exploiters": 0}
        write_json(LEAGUE, league)

    x = np.array(state["x"], dtype=float)
    specs = {m["id"]: read_json(HOME / m["spec"]) for m in league["members"]}

    def save():
        state.update(x=x.tolist(), rng=rng.bit_generator.state)
        write_json(LEAGUE, league)
        write_json(STATE, state)

    def log(text):
        print(text, flush=True)

    with Bridge() as bridge:
        while state["generation"] < a.generations:
            if a.stop_at and (time.monotonic() - started) / 60 > a.stop_at:
                break
            g = state["generation"]
            tick = time.monotonic()
            with Meter(bridge, "league", round=a.round):
                # Opponents: the latest frozen self, then members drawn toward those the main team loses to.
                pool = [m for m in league["members"] if not m.get("removed")]
                latest = [m for m in pool if m["role"] in ("main", "anchor")][-1]
                rest = [m for m in pool if m is not latest]
                w = np.array([(1 - m["p"]) ** 2 + .02 for m in rest]) if a.sampling == "pfsp" else np.ones(len(rest))
                picked = rng.choice(len(rest), size=min(a.opponents - 1, len(rest)), replace=False, p=w / w.sum())
                opponents = [latest] + [rest[i] for i in picked]
                eps, candidates = perturb(x, rng, a.population, a.sigma, spread)
                diff = meet(bridge, [team(f"candidate-{i}", to_dna(c)) for i, c in enumerate(candidates)],
                            [specs[m["id"]] for m in opponents], seeds(EXPERIMENT, "train", a.seeds, g * 16))
                f = fitness(diff)
                # The whole population sits near the centre, so its results sharpen the estimate against each opponent.
                shares = {}
                for k, m in enumerate(opponents):
                    shares[m["id"]] = round(score(diff[:, k]), 3)
                    m["p"] = round(.5 * m["p"] + .5 * shares[m["id"]], 4)
                x = step(x, eps, f, a.sigma, spread, a.lr)
            state["generation"] = g + 1
            row = {"generation": g + 1, "round": a.round, "centre": round(float(f[0]), 4), "mean": round(float(f[1:].mean()), 4),
                   "max": round(float(f[1:].max()), 4), "opponents": [m["id"] for m in opponents], "share": shares,
                   "centreGd": {m["id"]: round(float(diff[0, k].mean()), 3) for k, m in enumerate(opponents)},
                   "dna": to_dna(x), "genes": names, "games": int(diff.size), "seconds": round(time.monotonic() - tick, 1)}
            if (g + 1) % a.freeze_every == 0:
                name = f"main-g{g + 1:03d}"
                specs[name] = team(f"Generation {g + 1}", to_dna(x))
                write_json(SPEC_DIR / f"{name}.json", specs[name])
                league["members"].append({"id": name, "label": f"Generation {g + 1}", "kind": "checkpoint", "role": "main",
                                          "step": g + 1, "spec": f"specs/{name}.json", "p": .5})
                row["frozen"] = name
            with LOG.open("a") as file:
                file.write(json.dumps(row) + "\n")
            log(f"gen {g + 1}/{a.generations} centre {f[0]:+.3f} mean {f[1:].mean():+.3f} vs {','.join(row['opponents'])} "
                f"{row['seconds']} s  " + " ".join(f"{n}={row['dna'][n]:g}" for n in names))
            save()

            if a.exploit_every and (g + 1) % a.exploit_every == 0:
                number = state["exploiters"] + 1
                name = f"exploiter-g{g + 1:03d}"
                target = team("main", to_dna(x))
                starts = [{"id": "hand-written", "x": DEFAULT.tolist()}] + [
                    {"id": m["id"], "x": to_vector(dna_of(specs[m["id"]])).tolist()}
                    for m in league["members"] if m["role"] in ("seed", "exploiter") and not m.get("removed")]
                with Meter(bridge, "league-exploiter", round=a.round):
                    ex, history = exploit(bridge, target, starts, mask, generations=a.exploit_generations, population=a.population,
                                          n_seeds=a.exploit_seeds, screen_seeds=a.screen_seeds, offset=10_000_000 + number * 10_000,
                                          rng=rng, label=name, log=log)
                    check = meet(bridge, [target], [team(name, to_dna(ex))], seeds(EXPERIMENT, "train", 16, 10_000_000 + number * 10_000 + 5000))
                specs[name] = team(f"Exploiter of generation {g + 1}", to_dna(ex))
                write_json(SPEC_DIR / f"{name}.json", specs[name])
                p_main = score(check[0])
                league["members"].append({"id": name, "label": f"Exploiter of generation {g + 1}", "kind": "opponent", "role": "exploiter",
                                          "step": g + 1, "spec": f"specs/{name}.json", "p": round(p_main, 4),
                                          "gdAgainstMain": round(float(-check.mean()), 3)})
                state["exploiters"] = number
                with EXPLOITER_LOG.open("a") as file:
                    file.write(json.dumps({"id": name, "target": f"main at generation {g + 1}", "round": a.round, "history": history,
                                           "gdAgainstMain": round(float(-check.mean()), 3), "mainShare": round(p_main, 3)}) + "\n")
                log(f"{name}: goal difference against the main team {-check.mean():+.3f} over {check.size} games")
                save()
    print("stopped at generation", state["generation"], flush=True)


if __name__ == "__main__":
    main()
