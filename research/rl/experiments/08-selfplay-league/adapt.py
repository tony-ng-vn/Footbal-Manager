"""Adapting when the opponent changes style mid-game.

Games last two minutes. The opponent plays one style and changes to another
at sixty seconds. The adaptive team owns a few frozen league styles and a
touchline coach that picks one each second from the sideline sample only
(possession by proximity, territory, pressure counts: what the 11v11 coach
reads). The coach is trained with an evolution strategy against pairs of
league members and scored against pairs of styles the league never met.

  python adapt.py styles                 # pick complementary styles from the ladder cross-table
  python adapt.py train --generations 20 # best fixed style on training pairs, then evolve the coach (resumable)
  python adapt.py evaluate               # held-out pairs on final openings, coach against every fixed style
"""
from __future__ import annotations

import argparse

from common import *  # noqa: F403

FEATURES = 6  # bias, us, them, progress, pressure, behind: see dna.ts
STYLES = HERE / "adapt.styles.json"
PICKER = HERE / "adapt.picker.json"
LOG = HERE / "logs" / "adapt.jsonl"
STATE = OUT / "adapt" / "state.json"
# Ordered pairs of styles the league never trained against: first style, then the style after sixty seconds.
HELD_PAIRS = [("compact", "stretched"), ("stretched", "held-press-carry"), ("track-ball", "held-deep-shooters"),
              ("held-deep-shooters", "unfamiliar"), ("held-press-carry", "held-wide-passing"), ("held-narrow-direct", "compact")]


def held_out() -> dict:
    """The default held-out support profiles and the held-out styles, as DNA so a scripted switch can use them."""
    styles = {"compact": with_genes(range=5.5, depth=.64), "stretched": with_genes(range=10, depth=.24),
              "intermediate": with_genes(range=8, depth=.5), "unfamiliar": with_genes(range=9, depth=.62),
              "track-ball": with_genes(gaze=1)}
    for s in read_json(HERE / "styles.json")["heldOut"]:
        styles[s["id"]] = with_genes(**s["genes"])
    return styles


def switch_games(bridge, teams, pairs, opponents, seed_list):
    """Every team against every scripted pair on the same openings from both sides.

    Returns goal difference [team, pair, opening, side] from the team's side, and the raw results.
    """
    jobs = []
    for t in teams:
        for first, second in pairs:
            opponent = switching(f"{first} then {second}", opponents[first], opponents[second], 60)
            for seed in seed_list:
                for side in (0, 1):
                    jobs.append(job("3v3", opponent if side else t, t if side else opponent, seed, seconds=120))
    results = bridge.run(jobs)
    diff = np.array([gd(r, i % 2) for i, r in enumerate(results)], dtype=float)
    return diff.reshape(len(teams), len(pairs), len(seed_list), 2), results


def centered_ranks(f):
    ranks = np.empty(len(f))
    ranks[np.argsort(f, kind="stable")] = np.arange(len(f))
    return ranks / (len(f) - 1) - .5


def choose_styles(k: int):
    """Greedy cover of the cross-table: the best single style, then whichever adds most when the best of the set is played."""
    table = read_json(HERE / "crosstable.json")
    share, ids = table["share"], table["order"]
    specs = {m["id"]: read_json(HERE / m["spec"]) for m in read_json(HERE / "league.json")["members"]}
    dna = {i: (to_dna(DEFAULT) if i == "baseline" else dna_of(specs[i])) for i in ids if i in specs}
    ids = [i for i in ids if dna.get(i) is not None]  # a guest without DNA cannot be one style of a coached team
    best = max(ids, key=lambda c: np.mean([share[c][o] for o in ids if o != c]))
    chosen = [best]
    while len(chosen) < k:
        def cover(c):
            rest = [o for o in ids if o not in chosen and o != c]
            return np.mean([max(share[s][o] for s in chosen + [c]) for o in rest])
        chosen.append(max((c for c in ids if c not in chosen), key=cover))
    opponents = [o for o in ids if o not in chosen]
    single = float(np.mean([share[best][o] for o in opponents]))
    oracle = float(np.mean([max(share[s][o] for s in chosen) for o in opponents]))
    out = {"experiment": EXPERIMENT, "from": "crosstable.json (selection openings)", "gamesPerPair": table["gamesPerPair"],
           "styles": [{"id": s, "dna": dna[s]} for s in chosen], "opponents": [{"id": o, "dna": dna[o]} for o in opponents],
           "share": {s: {o: share[s][o] for o in opponents} for s in chosen},
           "bestSingle": best, "bestSingleShare": round(single, 4), "oracleShare": round(oracle, 4),
           "room": round(oracle - single, 4),
           "note": "room is the share of points a perfect picker would add over the best single style against league opponents. "
                   "Near zero means one style dominates and a coach has nothing to gain."}
    write_json(STYLES, out)
    print("styles", chosen, "best single", best, f"share {single:.3f} oracle {oracle:.3f} room {oracle - single:+.3f}")
    for s in chosen:
        print(f"  {s:>18} " + " ".join(f"{o[-10:]}={share[s][o]:.2f}" for o in opponents))


def train(a):
    cfg = read_json(STYLES)
    opponents = {o["id"]: o["dna"] for o in cfg["opponents"]}
    all_pairs = [(x, y) for x in opponents for y in opponents if x != y]
    rng = np.random.default_rng(88)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with Bridge() as bridge:
        if STATE.exists():
            state = read_json(STATE)
            rng.bit_generator.state = state["rng"]
            print(f"resuming the coach at generation {state['generation']}", flush=True)
        else:
            # The coach's default is the best fixed style on training switch games, so generation 0 equals it.
            picks = [all_pairs[i] for i in rng.choice(len(all_pairs), size=min(a.screen_pairs, len(all_pairs)), replace=False)]
            fixed = [team(s["id"], s["dna"]) for s in cfg["styles"]]
            with Meter(bridge, "adapt-train", seconds=120, step="fixed styles"):
                diff, _ = switch_games(bridge, fixed, picks, opponents, seeds(EXPERIMENT, "train", a.screen_seeds, 30_000_000))
            means = diff.mean(axis=(1, 2, 3))
            order = [int(i) for i in np.argsort(-means)]
            styles = [cfg["styles"][i] for i in order]
            x = np.zeros(len(styles) * FEATURES)
            x[0] = .5
            state = {"generation": 0, "x": x.tolist(), "styles": styles,
                     "fixedOnTraining": {cfg["styles"][i]["id"]: round(float(means[i]), 4) for i in order},
                     "fixedGames": int(diff[0].size), "history": []}
            print("fixed styles on training pairs:", state["fixedOnTraining"], flush=True)
        styles = state["styles"]
        names = [s["id"] for s in styles]
        dnas = [s["dna"] for s in styles]
        x = np.array(state["x"], dtype=float)

        def save():
            state.update(x=x.tolist(), rng=rng.bit_generator.state)
            write_json(STATE, state)
            write_json(PICKER, {"experiment": EXPERIMENT, "styles": styles, "names": names, "features": ["bias", "us", "them", "progress", "pressure", "behind"],
                                "weights": x.reshape(len(styles), FEATURES).round(4).tolist(), "bestFixed": names[0],
                                "fixedOnTraining": state["fixedOnTraining"], "generations": state["generation"], "history": state["history"]})

        save()
        while state["generation"] < a.generations:
            g = state["generation"]
            eps = rng.standard_normal((a.population // 2, len(x)))
            candidates = [x] + [x + s * a.sigma * e for e in eps for s in (1, -1)]
            picks = [all_pairs[i] for i in rng.choice(len(all_pairs), size=min(a.pairs, len(all_pairs)), replace=False)]
            teams = [coached(f"coach-{i}", dnas, names, c.reshape(len(styles), FEATURES)) for i, c in enumerate(candidates)]
            with Meter(bridge, "adapt-train", seconds=120):
                diff, _ = switch_games(bridge, teams, picks, opponents, seeds(EXPERIMENT, "train", a.seeds, 30_001_000 + g * 16))
            f = np.clip(diff, -3, 3).mean(axis=(1, 2, 3))
            u = centered_ranks(f[1:]).reshape(-1, 2)
            x = x + a.lr * a.sigma * ((u[:, 0] - u[:, 1])[:, None] * eps).mean(0)
            row = {"generation": g + 1, "centre": round(float(f[0]), 4), "mean": round(float(f[1:].mean()), 4), "max": round(float(f[1:].max()), 4),
                   "pairs": [f"{p[0]}>{p[1]}" for p in picks], "games": int(diff.size)}
            state["history"].append(row)
            state["generation"] = g + 1
            with LOG.open("a") as file:
                file.write(json.dumps({**row, "weights": x.reshape(len(styles), FEATURES).round(4).tolist()}) + "\n")
            print(f"coach gen {g + 1}/{a.generations} centre {f[0]:+.3f} mean {f[1:].mean():+.3f} max {f[1:].max():+.3f}", flush=True)
            save()


def style_timeline(result, side):
    """Seconds at which a coached team changed style, read from the label it puts in its stated reasons."""
    changes, last = [], None
    for frame in result["frames"]:
        tags = set()
        for player, intent in zip(frame["players"], frame["intents"]):
            if player["team"] == side and intent["reason"].startswith("["):
                tags.add(intent["reason"][1:intent["reason"].index("]")])
        if len(tags) == 1:
            tag = next(iter(tags))
            if tag != last:
                changes.append([round(frame["tick"] / 20, 2), tag])
                last = tag
    return changes


def evaluate(a):
    pk = read_json(PICKER)
    names, dnas = pk["names"], [s["dna"] for s in pk["styles"]]
    held = held_out()
    arms = {"coach": coached("coach", dnas, names, pk["weights"])}
    for name, dna in zip(names, dnas):
        arms[f"fixed {name}"] = team(name, dna)
    openings = seeds(EXPERIMENT, a.split, a.count, a.offset)
    with Bridge() as bridge, Meter(bridge, f"adapt-{a.split}", seconds=120):
        diff, results = switch_games(bridge, list(arms.values()), HELD_PAIRS, held, openings)
    labels = list(arms)
    per_opening = diff.mean(axis=(1, 3))  # [arm, opening]: mean over pairs and sides
    best = 1  # the best fixed style on training pairs is the coach's first style
    hindsight = 1 + int(np.argmax(per_opening[1:].mean(1)))
    per_arm = len(HELD_PAIRS) * len(openings) * 2
    flags = {}
    for i, label in enumerate(labels):
        chunk = results[i * per_arm:(i + 1) * per_arm]
        flags[label] = flag_row(chunk, [j % 2 for j in range(per_arm)])
    main_diff = summarize(per_opening[0] - per_opening[best])
    out = {"experiment": EXPERIMENT, "seconds": 120, "switchAt": 60,
           "seeds": {"split": a.split, "first": openings[0], "count": len(openings)}, "pairs": [f"{x} then {y}" for x, y in HELD_PAIRS],
           "games": int(diff.size), "styles": names, "trainedGenerations": pk["generations"],
           "arms": {label: {"gd": summarize(per_opening[i]), "flags": flags[label]} for i, label in enumerate(labels)},
           "bestFixedOnTraining": labels[best], "bestFixedInHindsight": labels[hindsight],
           "coachMinusBestFixed": main_diff, "verdict": verdict(main_diff),
           "coachMinusHindsight": summarize(per_opening[0] - per_opening[hindsight]),
           "byPair": {f"{x} then {y}": {label: round(float(diff[i, k].mean()), 4) for i, label in enumerate(labels)}
                      for k, (x, y) in enumerate(HELD_PAIRS)}}
    write_json(HERE / "adapt.json", out)
    for i, label in enumerate(labels):
        print(f"{label:>28}: {out['arms'][label]['gd']['mean']:+.3f} {out['arms'][label]['gd']['ci95']}")
    print("coach minus best fixed:", main_diff, out["verdict"])


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("command", choices=["styles", "train", "evaluate"])
    p.add_argument("--styles", type=int, default=3)
    p.add_argument("--generations", type=int, default=20)
    p.add_argument("--population", type=int, default=16)
    p.add_argument("--pairs", type=int, default=4, help="scripted pairs per generation")
    p.add_argument("--seeds", type=int, default=2, help="openings per pair per generation, each from both sides")
    p.add_argument("--screen-pairs", type=int, default=12)
    p.add_argument("--screen-seeds", type=int, default=4)
    p.add_argument("--sigma", type=float, default=.6)
    p.add_argument("--lr", type=float, default=1.)
    p.add_argument("--split", default="final", choices=["validation", "final"])
    p.add_argument("--count", type=int, default=32)
    p.add_argument("--offset", type=int, default=2000)
    a = p.parse_args()
    if a.command == "styles":
        choose_styles(a.styles)
    elif a.command == "train":
        train(a)
    else:
        evaluate(a)


if __name__ == "__main__":
    main()
