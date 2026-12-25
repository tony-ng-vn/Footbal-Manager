"""Summaries of window rows from windows.ts, clustered by opening seed.

    python analyze.py rows.jsonl [more.jsonl ...] [--arms cover@1,cover@5] [--json out.json]

Counts are windows with an event. The change is arm minus the hand-written
source in percentage points over all windows. Intervals group every window
and both sides of an opening together, as the registered pressing protocol does.
"""
import json, sys, argparse
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "train"))
from resampling import bootstrap_sums  # noqa: E402

KEYS = ["recovery", "shot", "forward", "progress", "goal", "exposed", "pressed"]
# Registered reward: a recovery counts for one, any danger against one, a conceded goal one more.
WEIGHTS = np.array([1.0, 0, 0, 0, -1.0, -1.0, 0])


def load(paths):
    rows = []
    for path in paths:
        with open(path) as f:
            rows += [json.loads(line) for line in f if line.strip()]
    return rows


def clustered(per_seed_net, per_seed_n, resamples=2000, rng=None):
    """Ratio estimate sum(net)/sum(n) with the protocol's seed-clustered interval and a seed bootstrap."""
    net, n = np.asarray(per_seed_net, float), np.asarray(per_seed_n, float)
    g, total = len(n), n.sum()
    if not total:
        return None
    delta = net.sum() / total
    half = 1.96 * np.sqrt(g / (g - 1) * ((net - delta * n) ** 2).sum()) / total if g > 1 else 0.0
    rng = rng or np.random.default_rng(4)
    gains, counts = bootstrap_sums(rng, resamples, net, n)
    boots = gains / np.maximum(1, counts)
    lo, hi = np.percentile(boots, [2.5, 97.5])
    return {"delta": 100 * delta, "ci95": [100 * (delta - half), 100 * (delta + half)], "boot95": [100 * lo, 100 * hi]}


def summarize(rows, arm, where=None):
    seeds = {}
    totals = {"windows": 0, "changed": 0, "src": np.zeros(7), "arm": np.zeros(7), "gained": np.zeros(7), "lost": np.zeros(7)}
    for row in rows:
        s = seeds.setdefault(row["seed"], {"n": 0, "net": np.zeros(7), "reward": 0.0})
        for w in row["windows"]:
            if where and not where(row, w):
                continue
            a, b = np.array(w["arms"][arm]), np.array(w["src"])
            s["n"] += 1
            s["net"] += a - b
            s["reward"] += float(WEIGHTS @ (a - b))
            totals["windows"] += 1
            totals["changed"] += int((a != b).any())
            totals["src"] += b
            totals["arm"] += a
            totals["gained"] += (a > b)
            totals["lost"] += (a < b)
    ns = [s["n"] for s in seeds.values()]
    out = {"arm": arm, "seeds": len(seeds), "windows": totals["windows"], "outcomeChanged": totals["changed"], "measures": {}}
    for i, key in enumerate(KEYS):
        c = clustered([s["net"][i] for s in seeds.values()], ns)
        out["measures"][key] = {"source": int(totals["src"][i]), "arm": int(totals["arm"][i]),
                                "added": int(totals["gained"][i]), "removed": int(totals["lost"][i]), **(c or {})}
    out["reward"] = clustered([s["reward"] for s in seeds.values()], ns)
    return out


def oracle(rows, arm, key=0):
    """Always picking the better of source and arm per window: the ceiling for a choice between the two."""
    gain = loss = 0
    for row in rows:
        for w in row["windows"]:
            d = w["arms"][arm][key] - w["src"][key]
            gain += d > 0
            loss += d < 0
    return {"arm": arm, "windowsBetter": gain, "windowsWorse": loss}


def show(s):
    print(f"\n{s['arm']}: {s['windows']} windows, {s['seeds']} seeds, {s['outcomeChanged']} with a changed outcome")
    for key, m in s["measures"].items():
        if "delta" in m:
            print(f"  {key:9s} {m['source']:6d} -> {m['arm']:6d}  +{m['added']:4d} -{m['removed']:4d}  {m['delta']:+.2f} pp"
                  f"  [{m['ci95'][0]:+.2f}, {m['ci95'][1]:+.2f}]  boot [{m['boot95'][0]:+.2f}, {m['boot95'][1]:+.2f}]")
    r = s["reward"]
    if r:
        print(f"  reward    {r['delta']:+.2f} per 100 windows [{r['ci95'][0]:+.2f}, {r['ci95'][1]:+.2f}]")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--arms")
    ap.add_argument("--json")
    args = ap.parse_args()
    rows = load(args.paths)
    arms = args.arms.split(",") if args.arms else sorted(rows[0]["windows"][0]["arms"]) if rows[0]["windows"] else []
    print(f"{len(rows)} minutes, late {sum(r['late'] for r in rows)}, superseded {sum(r['superseded'] for r in rows)}, "
          f"replayed for a missing copy {sum(r['recovered'] for r in rows)}")
    n = sum(len(r["windows"]) for r in rows)
    for span in ("1", "5"):
        e = sum(1 for r in rows for w in r["windows"] if w["count"].get(span))
        print(f"windows with an eligible decision in the first {span} s: {e} of {n}")
    result = {"minutes": len(rows), "arms": {}, "oracle": {}}
    for arm in arms:
        s = summarize(rows, arm)
        show(s)
        o = oracle(rows, arm)
        print(f"  oracle on recovery: better in {o['windowsBetter']}, worse in {o['windowsWorse']}"
              f" -> ceiling {100 * o['windowsBetter'] / max(1, n):+.2f} pp")
        result["arms"][arm] = s
        result["oracle"][arm] = o
    if args.json:
        json.dump(result, open(args.json, "w"), indent=1)
