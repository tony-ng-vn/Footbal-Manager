"""Find clip windows on demo openings from the event logs.

  python clips.py [--count 8 --seconds 60 --window 14]

Plays the game's looks and the option against the low block from the same
kickoff and lists the windows where the option's team strings passes together
and the game's looks does not. Demo seeds only: never quote statistics from them.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import Bridge, job, seeds  # noqa: E402


def passes(events, team=0):
    """Completed passes by `team`: a pass strike followed by a teammate's control before any opponent contact."""
    out, pending = [], None
    for e in events:
        if e["kind"] == "strike" and e["team"] == team and e.get("action") == "pass":
            pending = e
        elif e["kind"] in ("strike", "touch", "control") and pending is not None:
            if e["team"] != team:
                pending = None
            elif e["kind"] == "control" and e["player"] != pending["player"] and e["time"] - pending["time"] <= 2:
                out.append((pending["time"], pending["player"], e["player"]))
                pending = None
        elif e["kind"] == "restart":
            pending = None
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=8)
    ap.add_argument("--seconds", type=int, default=60)
    ap.add_argument("--window", type=float, default=14)
    args = ap.parse_args()
    looks, around, low = (json.loads((HERE / "specs" / f).read_text()) for f in ("looks.json", "around.json", "low-block.json"))
    seed_list = seeds("06-learned-gaze", "demo", args.count, 5_000_000)
    jobs = [job("11v11", home, low, s, seconds=args.seconds, events=True) for s in seed_list for home in (looks, around)]
    with Bridge() as bridge:
        results = bridge.run(jobs)
    rows = []
    for i, s in enumerate(seed_list):
        left, right = passes(results[2 * i]["events"]), passes(results[2 * i + 1]["events"])
        for start in range(0, args.seconds - int(args.window) + 1, 2):
            inside = lambda ps: [p for p in ps if start <= p[0] < start + args.window]
            a, b = inside(left), inside(right)
            rows.append((len(b) - len(a), s, start, len(a), len(b), b))
    rows.sort(key=lambda r: (-r[0], r[1], r[2]))
    for d, s, start, a, b, chain in rows[:12]:
        print(f"seed {s} {start:>3}-{start + args.window:.0f} s: looks {a}, option {b} completed passes;",
              " ".join(f"{t:.1f}:{p.split('-')[1]}>{r.split('-')[1]}" for t, p, r in chain))


if __name__ == "__main__":
    main()
