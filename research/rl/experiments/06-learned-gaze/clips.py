"""Find clips on demo seeds: openings where the learned team and the baseline
visibly part ways, and receptions the learned receiver met after a look away
from the torso.

  python clips.py scan --spec specs/final.json --count 16          # which openings differ, and how
  python clips.py look --spec specs/final.json --seed 680000004    # when they part, and which receptions followed a glance
"""
# Rules for media.json, from the media renderer:
# - A clip with "gaze": true records each player's line of sight. The renderer draws a wedge for the `focus` players,
#   so pick focus players whose looking visibly differs.
# - Never set "sample": true. Spec labels are the scoreboard names: use the short ones in specs/media/.
# - In a compare clip the left side is the reference and the right side the learned one (else set "role" on a side).
# - A compare clip that starts at 0 shows the moment the two matches split. Keep the main clip to 10 to 20 seconds.
# - Re-record after any spec change and copy the recordings to artifacts/rl-showcase/06-learned-gaze/replays.
from __future__ import annotations

import argparse
import json
import math

from common import BASELINE, EXPERIMENT, HERE, Bridge, job, seeds


def receptions(events, team):
    """Times of direct receptions by `team`, counted as the shared metrics count them (approximately: the next control
    by a different teammate within two seconds of a pass)."""
    out, last = [], None
    for e in events:
        if e["kind"] == "strike" and e.get("action") == "pass":
            last = e
        elif e["kind"] == "control":
            if last and e["team"] == last["team"] == team and e["player"] != last["player"] and e["time"] - last["time"] <= 2:
                out.append((round(e["time"], 2), e["player"]))
            last = None
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["scan", "look"])
    ap.add_argument("--spec", required=True)
    ap.add_argument("--count", type=int, default=16)
    ap.add_argument("--offset", type=int, default=0)
    ap.add_argument("--seed", type=int)
    ap.add_argument("--env", default="3v3")
    ap.add_argument("--seconds", type=int, default=60)
    ap.add_argument("--base")
    ap.add_argument("--away")
    args = ap.parse_args()
    spec = json.loads((HERE / args.spec).read_text())
    base = json.loads((HERE / args.base).read_text()) if args.base else BASELINE
    away = json.loads((HERE / args.away).read_text()) if args.away else base
    with Bridge() as bridge:
        if args.mode == "scan":
            seed_list = seeds(EXPERIMENT, "demo", args.count, args.offset)
            results = bridge.run([job(args.env, home, away, seed, seconds=args.seconds, events=True)
                                  for seed in seed_list for home in (spec, base)])
            for i, seed in enumerate(seed_list):
                a, b = results[2 * i], results[2 * i + 1]
                print(seed, "learned", a["score"], "direct", a["metrics"][0]["direct"], "passes", a["metrics"][0]["passes"],
                      "| baseline", b["score"], "direct", b["metrics"][0]["direct"], "passes", b["metrics"][0]["passes"],
                      "| goals", [round(e["time"], 1) for e in a["events"] if e["kind"] == "goal" and e["team"] == 0],
                      "vs", [round(e["time"], 1) for e in b["events"] if e["kind"] == "goal" and e["team"] == 0], flush=True)
        else:
            a, b = bridge.run([job(args.env, home, away, args.seed, seconds=args.seconds, frames=True, gaze=True)
                               for home in (spec, base)])
            parted = next((f["tick"] for f, g in zip(a["frames"], b["frames"])
                           if math.hypot(f["ball"]["x"] - g["ball"]["x"], f["ball"]["y"] - g["ball"]["y"]) > 1.5), None)
            first = next((f["tick"] for f, g in zip(a["frames"], b["frames"]) if f["players"] != g["players"]), None)
            print("first different player state at", None if first is None else first / 20, "s; ball 1.5 m apart at",
                  None if parted is None else parted / 20, "s")
            ids = [p["id"] for p in a["frames"][0]["players"]]
            for label, r in (("learned", a), ("baseline", b)):
                print(label, "score", r["score"], "goals", [(round(e["time"], 1), e["team"]) for e in r["events"] if e["kind"] == "goal"])
                for t, player in receptions(r["events"], 0):
                    k = ids.index(player)
                    window = [f for f in r["frames"] if t - 1.5 <= f["tick"] / 20 <= t]
                    turn = max((abs(math.atan2(math.sin(f["gaze"][k] - f["players"][k]["facing"]),
                                               math.cos(f["gaze"][k] - f["players"][k]["facing"]))) for f in window), default=0)
                    print(f"  reception {t:6.2f} s by {player}, largest look away in the 1.5 s before: {math.degrees(turn):5.1f} deg")


if __name__ == "__main__":
    main()
