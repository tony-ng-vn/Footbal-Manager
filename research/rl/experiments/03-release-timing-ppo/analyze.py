"""Read branching logs from oracle.ts and summarize the room at the release.

  python analyze.py ceiling <oracle.jsonl> <go.jsonl>     paired closed-loop ceiling against always going
  python analyze.py room <go.jsonl>                       per-choice outcome differences on the baseline's own path
"""
from __future__ import annotations

import json
import sys
from collections import defaultdict

from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "train"))
from resampling import bootstrap_sums  # noqa: E402

FIELDS = ["gf", "ga", "direct", "turnovers", "oppDirect", "oppTurnovers", "shots", "shotsAgainst"]
W = np.array([1, -1, .05, -.1, 0, 0, 0, 0])


def load(path):
    return [json.loads(line) for line in open(path) if line.strip()]


def interval(d, resamples=2000, seed=0):
    d = np.asarray(d, float)
    rng = np.random.default_rng(seed)
    boots = bootstrap_sums(rng, resamples, d)[0] / len(d)
    se = d.std(ddof=1) / np.sqrt(len(d))
    return {"mean": round(float(d.mean()), 4), "ci95": [round(float(d.mean() - 1.96 * se), 4), round(float(d.mean() + 1.96 * se), 4)],
            "boot95": [round(float(np.quantile(boots, .025)), 4), round(float(np.quantile(boots, .975)), 4)],
            "gained": int((d > 0).sum()), "equal": int((d == 0).sum()), "lost": int((d < 0).sum()), "n": len(d)}


def team_row(game):
    t = game["team"]
    mine, theirs = game["metrics"][t], game["metrics"][1 - t]
    f = game["flags"][t]
    return {"gd": game["score"][t] - game["score"][1 - t], "goals": mine["goals"], "conceded": theirs["goals"],
            "direct": mine["direct"], "openDirect": mine["openDirect"], "passes": mine["passes"], "turnovers": mine["turnovers"],
            "shots": mine["shots"], "shotsAgainst": theirs["shots"], "possession": mine["possession"],
            "bursts": f["contactBursts"], "repeat": f["repeatStrikes"], "outside": f["outside"]}


def ceiling(oracle_path, go_path):
    oracle = {(g["seed"], g["team"]): g for g in load(oracle_path)}
    go = {(g["seed"], g["team"]): g for g in load(go_path)}
    keys = sorted(set(oracle) & set(go))
    seeds = sorted({k[0] for k in keys if (k[0], 0) in oracle and (k[0], 1) in oracle and (k[0], 0) in go and (k[0], 1) in go})
    out = {"seeds": len(seeds), "games": 2 * len(seeds)}
    for m in ["gd", "goals", "conceded", "direct", "passes", "turnovers", "shots", "shotsAgainst", "possession", "bursts", "repeat"]:
        diffs = [np.mean([team_row(oracle[(s, t)])[m] - team_row(go[(s, t)])[m] for t in (0, 1)]) for s in seeds]
        base = np.mean([team_row(go[(s, t)])[m] for s in seeds for t in (0, 1)])
        best = np.mean([team_row(oracle[(s, t)])[m] for s in seeds for t in (0, 1)])
        out[m] = {"baseline": round(float(base), 4), "oracle": round(float(best), 4), **interval(diffs)}
    chosen, lengths = defaultdict(int), []
    for s in seeds:
        for t in (0, 1):
            runs = defaultdict(lambda: [-10, 0])
            for row in oracle[(s, t)]["rows"]:
                chosen[(row["action"], row["chosen"])] += 1
                r = runs[row["player"]]
                if row["chosen"] != "go":
                    r[1] = r[1] + 1 if row["tick"] - r[0] <= 10 else 1
                    r[0] = row["tick"]
                    lengths.append(r[1])
    out["choices"] = {f"{a}:{c}": n for (a, c), n in sorted(chosen.items())}
    out["longestWait"] = max(lengths) if lengths else 0
    print(json.dumps(out, indent=1))


def room(go_path):
    games = load(go_path)
    by = defaultdict(list)
    for g in games:
        for row in g["rows"]:
            for c, o in row["out"].items():
                if c == "go":
                    continue
                for window in ("early", "full"):
                    d = (np.array(o[window]) - np.array(row["out"]["go"][window]))
                    by[(row["action"], c, window)].append(d)
    print("rows", sum(len(g["rows"]) for g in games), "games", len(games))
    print(f"{'kick':6} {'choice':10} {'window':5} {'n':>5} {'dValue':>8} {'se':>6} {'better':>6} {'worse':>6} {'oracle+':>8}  " + " ".join(f"{f:>9}" for f in FIELDS))
    for (a, c, window), rows in sorted(by.items()):
        d = np.array(rows)
        v = d @ W
        print(f"{a:6} {c:10} {window:5} {len(v):5d} {v.mean():+8.4f} {v.std(ddof=1) / np.sqrt(len(v)):6.4f} {(v > 1e-9).mean():6.3f} {(v < -1e-9).mean():6.3f} "
              f"{np.maximum(v, 0).mean():+8.4f}  " + " ".join(f"{x:+9.4f}" for x in d.mean(0)))


if __name__ == "__main__":
    {"ceiling": ceiling, "room": room}[sys.argv[1]](*sys.argv[2:])
