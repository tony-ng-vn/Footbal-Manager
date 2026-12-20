"""Replay each learned part of one player's shot from the same match moments."""
import argparse
import json
import os
from pathlib import Path

from open_play import HERE, METRICS, Arena, load, np, paired, parent, winner


def alternatives(trained, inherited, drill):
    # Each output reads the same frozen hidden state. Swap a whole output row
    # with its bias. The next observation still depends on the resulting action.
    for key in ("hidden", "bias", "forecast"):
        if trained[key] != inherited[key]:
            raise ValueError("Cannot isolate output rows across different feature maps")

    def restore(*indices):
        return {**trained, **{
            key: [inherited[key][i] if i in indices else row for i, row in enumerate(trained[key])]
            for key in ("output", "offset")
        }}

    # tanh(2) requests more than 12 m/s and saturates the real motor at 12.
    full_power = dict(trained, output=trained["output"][:3] + [[0.] * len(trained["bias"])],
                      offset=trained["offset"][:3] + [2.])
    return {
        "trained": trained, "parent": inherited, "drill": drill,
        "old_steps": restore(0, 1), "old_facing": restore(2), "old_swing": restore(3),
        "no_forecast": dict(trained, forecast=[0.]), "full_power": full_power,
    }


def compare(sim, actors, first, count):
    metadata, results = [], []
    for i in range(0, count, 16):
        batch = min(count - i, 16)
        metadata.append(load(sim, "components", first+i, batch))
        rows = sim.send(name="components", actors=list(actors.values()), detail=True)
        results.append(np.array(rows, dtype=int))
        print("Component checks", i+batch, "/", count, flush=True)
    meta = np.vstack(metadata)
    scores = dict(zip(actors, np.concatenate(results, axis=1), strict=True))
    scores["game"] = meta[:, 3:]

    def report(mask):
        return {
            "n": int(mask.sum()),
            "metrics": {k: dict(zip(METRICS, r[mask].sum(0).tolist(), strict=True)) for k, r in scores.items()},
            "paired": {k: paired(meta[mask], scores["trained"][mask], r[mask], first, count)
                       for k, r in scores.items() if k != "trained"},
        }

    all_shots = report(np.ones(len(meta), dtype=bool))
    return {"start": first, "games": count, "shots": all_shots, "first": report(meta[:, 2] == 1),
            "passes": all(all_shots["paired"][k]["interval_pp"][0] > 0 for k in ("parent", "game"))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, default=HERE / "open-play.json")
    parser.add_argument("--revision", required=True)
    parser.add_argument("--development", action="store_true")
    args = parser.parse_args()
    study = json.loads(args.file.read_text())
    if not args.development and not study["validation"]["passes"]:
        raise SystemExit("Keep the new panel closed after a failed validation")
    selected = winner(study["match"])
    actors = alternatives(selected["actor"], parent(), winner(study["drill"])["actor"])
    if hasattr(os, "nice"):
        os.nice(19)
    os.environ["FINISHING_REV"] = args.revision
    panel = (1450, 24) if args.development else (6044000, 128)
    with Arena("open-play.ts", pinned=True) as sim:
        result = compare(sim, actors, *panel)
    print(json.dumps({"revision": args.revision, "model": [selected["seed"], selected["selected"]], **result}))


if __name__ == "__main__":
    main()
