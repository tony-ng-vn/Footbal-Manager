"""Exploit audit helpers, run after the final was scored. They re-play final openings with events kept.

  python audit.py openings --spec specs/final.json --count 32                          # per-opening goal difference, held-out panel
  python audit.py watch --spec specs/final.json --seed 670000003 --opponent compact    # every goal and the play before it, both arms
  python audit.py replay --spec specs/final.json --count 8                             # the shared replay audit on both arms
"""
from __future__ import annotations

import argparse
import json
from collections import Counter

from common import BASELINE, EXPERIMENT, HERE, Bridge, job, seeds

# The held-out panel of research/rl/core/plans.ts.
HELD_OUT = [
    {"label": "compact", "profile": {"range": 5.5, "depth": .64}},
    {"label": "stretched", "profile": {"range": 10, "depth": .24}},
    {"label": "intermediate", "profile": {"range": 8, "depth": .5}},
    {"label": "unfamiliar", "profile": {"range": 9, "depth": .62}},
    {"label": "track-ball", "attention": "trackBall"},
]


def gd(result, side):
    return result["score"][side] - result["score"][1 - side]


def openings(args, bridge, spec):
    seed_list = seeds(EXPERIMENT, "final", args.count, args.offset)
    jobs, index = [], []
    for opponent in HELD_OUT:
        for seed in seed_list:
            for side in (0, 1):
                for arm, us in enumerate((spec, BASELINE)):
                    jobs.append(job("3v3", opponent if side else us, us if side else opponent, seed, seconds=60))
                    index.append((opponent["label"], seed, side, arm))
    results = bridge.run(jobs)
    table = {}
    for (opponent, seed, side, arm), r in zip(index, results):
        row = table.setdefault(seed, {}).setdefault(opponent, [0., 0.])
        row[arm] += gd(r, side) / 2
    rows = sorted(((sum(a - b for a, b in v.values()) / len(v), seed, v) for seed, v in table.items()), reverse=True)
    for diff, seed, v in rows:
        print(seed, f"{diff:+.2f}", " ".join(f"{name} {a - b:+.1f}" for name, (a, b) in v.items()))


def story(result, side, before=7.):
    """Each goal with the contacts of the seconds before it."""
    out = []
    events = result["events"]
    for goal in (e for e in events if e["kind"] == "goal"):
        chain = [e for e in events if goal["time"] - before <= e["time"] < goal["time"] and e["kind"] in ("strike", "control", "out", "restart")]
        text = " ".join(f"{e['time']:.1f}:{'us' if e['team'] == side else 'them'}:{(e.get('action') or e['kind'])}"
                        + (f"#{e['player'].split('-')[-1]}" if e.get("player") else "") for e in chain[-9:])
        out.append(f"   goal {goal['time']:5.1f} s by {'us' if goal['team'] == side else 'them'} | {text}")
    return out


def watch(args, bridge, spec):
    opponent = next(o for o in HELD_OUT if o["label"] == args.opponent)
    for side in (0, 1):
        runs = bridge.run([job("3v3", opponent if side else us, us if side else opponent, args.seed, seconds=60, events=True)
                           for us in (spec, BASELINE)])
        for name, r in zip(("learned ", "baseline"), runs):
            kinds = Counter((e.get("action") or e["kind"]) for e in r["events"] if e["team"] == side and e["kind"] == "strike")
            m, f = r["metrics"][side], r["flags"][side]
            print(f"{name} as {'away' if side else 'home'}: score {r['score'][side]}-{r['score'][1 - side]} strikes {dict(kinds)} "
                  f"direct {m['direct']} turnovers {m['turnovers']} territory {m['territory']:.2f} "
                  f"bursts {f['contactBursts']} concentrated {len(f['concentrated'])} outside {f['outside']:.2f}")
            print("\n".join(story(r, side)))


def replay(args, bridge, spec):
    seed_list = seeds(EXPERIMENT, "final", args.count, args.offset)
    for name, us in (("learned", spec), ("baseline", BASELINE)):
        errors, warnings = Counter(), Counter()
        for r in bridge.run([job("3v3", us, BASELINE, seed, seconds=60, audit=True) for seed in seed_list]):
            errors.update(r["audit"]["errors"])
            warnings.update(r["audit"]["warnings"])
        print(name, "errors", dict(errors), "warnings", dict(warnings))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["openings", "watch", "replay"])
    ap.add_argument("--spec", required=True)
    ap.add_argument("--count", type=int, default=32)
    ap.add_argument("--offset", type=int, default=0)
    ap.add_argument("--seed", type=int)
    ap.add_argument("--opponent", default="compact")
    args = ap.parse_args()
    spec = json.loads((HERE / args.spec).read_text())
    with Bridge() as bridge:
        {"openings": openings, "watch": watch, "replay": replay}[args.mode](args, bridge, spec)


if __name__ == "__main__":
    main()
