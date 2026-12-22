"""What does a frozen policy do? Mean learned offset by phase and by where the ball is.

Plays the spec against the baseline with exploration off and reads the
recorded decisions. Offsets are in the player's attacking frame, in metres.

  python research/rl/experiments/05-offball-mappo/describe.py --spec research/rl/experiments/05-offball-mappo/specs/final.json
"""
from __future__ import annotations

import argparse
import json

import numpy as np

from common import BASELINE, EXPERIMENT, REWARD
from bridge import Bridge, job, seeds


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--spec", required=True)
    p.add_argument("--count", type=int, default=24)
    p.add_argument("--out", default=None)
    a = p.parse_args()
    team = json.loads(open(a.spec).read())
    bound = team["modules"][0]["params"].get("bound", 3.)
    with Bridge() as bridge:
        results = bridge.run([job("3v3", BASELINE if side else team, team if side else BASELINE, seed, seconds=60,
                                  collect=[side == 0, side == 1], explore=False, reward=REWARD)
                              for seed in seeds(EXPERIMENT, "validation", a.count, 5000) for side in (0, 1)])
    obs = np.concatenate([np.array(r["steps"]["obs"]) for r in results])
    act = np.concatenate([np.array(r["steps"]["act"]) for r in results])
    offset = bound * np.tanh(act)
    attack, ball_x, self_y = obs[:, 15] > 0, obs[:, 4], obs[:, 1]
    # Lateral offsets mirror with the pitch, so report them as "toward the ball's side" (+) or away (-).
    toward_ball = offset[:, 1] * np.sign(obs[:, 10] + 1e-12)
    rows = []
    for phase, mask in (("support (we have the ball)", attack), ("cover (they have the ball)", ~attack)):
        for zone, zmask in (("ball in own third", ball_x < -1 / 3), ("ball in middle third", np.abs(ball_x) <= 1 / 3),
                            ("ball in final third", ball_x > 1 / 3), ("all", np.ones(len(obs), bool))):
            m = mask & zmask
            if m.sum() < 10:
                continue
            rows.append({"phase": phase, "zone": zone, "decisions": int(m.sum()),
                         "forward": round(float(offset[m, 0].mean()), 2), "forwardSd": round(float(offset[m, 0].std()), 2),
                         "towardBallSide": round(float(toward_ball[m].mean()), 2),
                         "magnitude": round(float(np.hypot(offset[m, 0], offset[m, 1]).mean()), 2)})
    out = {"spec": team["label"], "games": len(results), "decisions": int(len(obs)), "boundMetres": bound, "rows": rows}
    for row in rows:
        print(row)
    if a.out:
        open(a.out, "w").write(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    main()
