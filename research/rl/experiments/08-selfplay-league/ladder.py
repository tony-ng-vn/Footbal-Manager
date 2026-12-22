"""Rate every league member on fixed ladder openings, hand-written team at 1000.

Builds ladder.config.json from league.json and guests.json, runs the shared
ladder command (round robin, cached per match) and writes ladder.json plus
crosstable.json with every pairing and any cycles.

A guest from another experiment is rated without retraining anything:

  python research/rl/experiments/08-selfplay-league/ladder.py --guest pass-choice=path/to/spec.json
  python research/rl/experiments/08-selfplay-league/ladder.py            # refit after training
  python research/rl/experiments/08-selfplay-league/ladder.py --final auto   # freeze the highest-rated main checkpoint

Only the new pairings are played. Everything else comes from the cache.
A guest's module files must exist at their repo-relative paths in this checkout.
"""
from __future__ import annotations

import argparse
import itertools
import subprocess

from common import *  # noqa: F403

LEAGUE = HERE / "league.json"
GUESTS = HERE / "guests.json"


def entries(final: str | None):
    out = []
    for m in read_json(LEAGUE)["members"]:
        if m.get("removed"):
            continue
        kind = "final" if m["id"] == final else m["kind"]
        out.append({"id": m["id"], "label": m["label"], "kind": kind, "step": m["step"], "spec": m["spec"]})
    last = max(e["step"] for e in out)
    for g in read_json(GUESTS)["guests"] if GUESTS.exists() else []:
        out.append({"id": g["id"], "label": g["label"], "kind": "opponent", "step": g.get("step", last), "spec": g["spec"]})
    return out


def cycles(ids, share, games, margin=.56):
    """Three-way cycles where each team takes at least `margin` of the points from the next."""
    found = []
    for a, b, c in itertools.combinations(ids, 3):
        for x, y, z in ((a, b, c), (a, c, b)):
            if share[x][y] >= margin and share[y][z] >= margin and share[z][x] >= margin:
                found.append({"teams": [x, y, z], "shares": [share[x][y], share[y][z], share[z][x]],
                              "weakest": min(share[x][y], share[y][z], share[z][x]), "gamesPerPair": games})
    return sorted(found, key=lambda c: -c["weakest"])


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--seeds", type=int, default=16)
    p.add_argument("--final", default=None, help="id of the member to mark as the final team, or `auto` for the highest-rated main checkpoint")
    p.add_argument("--guest", action="append", default=[], help="id=spec.json, added to guests.json and rated")
    p.add_argument("--label", action="append", default=[], help="id=Label for a guest")
    a = p.parse_args()
    if a.guest:
        guests = read_json(GUESTS) if GUESTS.exists() else {"note": "Teams from other experiments, rated against the league without retraining.", "guests": []}
        labels = dict(x.split("=", 1) for x in a.label)
        for item in a.guest:
            name, path = item.split("=", 1)
            spec = read_json(Path(path).expanduser().resolve())
            write_json(SPECS / "guests" / f"{name}.json", spec)
            guests["guests"] = [g for g in guests["guests"] if g["id"] != f"guest-{name}"] + [
                {"id": f"guest-{name}", "label": labels.get(name, spec["label"]), "spec": f"specs/guests/{name}.json", "from": path}]
        write_json(GUESTS, guests)

    config = {"experiment": EXPERIMENT, "title": "Self-play league ladder", "env": "3v3", "xLabel": "Generation", "mode": "roundrobin",
              "seconds": 60, "seeds": {"experiment": EXPERIMENT, "split": "selection", "count": a.seeds},
              "entries": entries(None if a.final == "auto" else a.final)}
    write_json(HERE / "ladder.config.json", config)
    started = time.monotonic()
    subprocess.run(["node", "--no-warnings", "research/rl/core/cli.ts", "ladder", "--config", str(HERE / "ladder.config.json"),
                    "--out", str(HERE / "ladder.json")], cwd=REPO, check=True)
    ladder = read_json(HERE / "ladder.json")
    if a.final == "auto":
        # The selection rule: the main checkpoint with the highest rating on these selection openings.
        best = max((e for e in ladder["entries"] if e["kind"] == "checkpoint"), key=lambda e: e["elo"])
        for e in config["entries"] + ladder["entries"]:
            if e["id"] == best["id"]:
                e["kind"] = "final"
        write_json(HERE / "ladder.config.json", config)
        write_json(SPECS / "final.json", {**read_json(HERE / best["spec"]), "label": "League champion"})
        print("final team:", best["id"], best["elo"], flush=True)
    final = next((e for e in ladder["entries"] if e["kind"] == "final"), None)
    if final:
        ladder["final"] = {"id": final["id"], "spec": "specs/final.json",
                           "rule": "The main checkpoint with the highest rating on the selection openings of this ladder."}
        write_json(HERE / "ladder.json", ladder)

    ids = [e["id"] for e in ladder["entries"]]
    share = {i: {} for i in ids}
    record = {i: {} for i in ids}
    for pair in ladder["pairs"]:
        n = pair["wins"] + pair["draws"] + pair["losses"]
        share[pair["a"]][pair["b"]] = round((pair["wins"] + .5 * pair["draws"]) / n, 3)
        share[pair["b"]][pair["a"]] = round((pair["losses"] + .5 * pair["draws"]) / n, 3)
        record[pair["a"]][pair["b"]] = [pair["wins"], pair["draws"], pair["losses"]]
        record[pair["b"]][pair["a"]] = [pair["losses"], pair["draws"], pair["wins"]]
    per_pair = 2 * a.seeds
    order = sorted(ladder["entries"], key=lambda e: -e["elo"])
    # A rating predicts every pairing. Where the table disagrees most, the league is not a single line.
    upsets = []
    for hi, lo in itertools.combinations(order, 2):
        expected = 1 / (1 + 10 ** ((lo["elo"] - hi["elo"]) / 400))
        got = share[hi["id"]][lo["id"]]
        if got < .5 and hi["elo"] - lo["elo"] > 25:
            upsets.append({"higher": hi["id"], "lower": lo["id"], "eloGap": round(hi["elo"] - lo["elo"], 1),
                           "expectedShare": round(expected, 3), "share": got, "record": record[hi["id"]][lo["id"]]})
    write_json(HERE / "crosstable.json", {
        "experiment": EXPERIMENT, "note": "share[a][b] is the share of points a took from b (win 1, draw one half). record is wins, draws, losses.",
        "seeds": ladder["seeds"], "gamesPerPair": per_pair, "order": [e["id"] for e in order],
        "elo": {e["id"]: e["elo"] for e in order}, "share": share, "record": record,
        "cycles": cycles(ids, share, per_pair)[:40], "upsets": sorted(upsets, key=lambda u: u["share"])[:40]})
    # Count only this call's wall clock. Cached pairings cost nothing.
    ledger("ladder", ladder["games"], 60, 0, wallSeconds=round(time.monotonic() - started, 1), cumulative=True)
    for e in order:
        print(f"{e['elo']:7.1f} [{e['lo']:7.1f}, {e['hi']:7.1f}]  {e['wins']:3d}/{e['draws']:3d}/{e['losses']:3d}  {e['id']}")


if __name__ == "__main__":
    main()
