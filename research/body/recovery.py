"""Single lateral recovery step for the standing player.

Create one Recovery per trial. Call control after mj_step1 and before mj_step2
so the centre of mass and foot frames reflect the current pose. Joint targets
are heuristic. Only the simulated dynamics decide when either foot plants.
"""

from math import sqrt

import mujoco as mj
import numpy as np

import body


def _smooth(phase):
    u = max(0.0, min(phase, 1.0))
    return u * u * (3 - 2 * u)


class Recovery:
    def __init__(self, model):
        self.start = None
        self.root = model.body("pelvis").id
        self.feet = [model.body(f"{side}_foot").id for side in ("left", "right")]
        # Hinge motors follow joint order, omitting the free root.
        self.hips = [model.joint(f"{side}_hip_roll").id - 1 for side in ("left", "right")]
        self.target = model.qpos0[7:].copy()

    def control(self, model: mj.MjModel, data: mj.MjData) -> None:
        mj.mj_subtreeVel(model, data)
        com = data.subtree_com[self.root]
        velocity = data.subtree_linvel[self.root]
        left, right = (data.xpos[i] for i in self.feet)
        if self.start is None:
            # Linear inverted pendulum capture point. Step when projected
            # load reaches the ankle line, before rolling onto the edge.
            capture = com[1] + velocity[1] * sqrt(com[2] / -model.opt.gravity[2])
            if right[1] < capture < left[1]:
                body.control(model, data)
                return
            self.start = data.time
            self.sign = 1 if capture >= left[1] else -1
            self.lead, self.trail = self.hips[::self.sign]

        t = data.time - self.start
        # Flex the knee to shorten the leg, sharing counter-rotation between
        # hip and ankle. Draw the foot back during extension to avoid reaching
        # too far forward as the pelvis pitches.
        bend = 0.78 * (_smooth(t / 0.07) - _smooth((t - 0.11) / 0.13))
        back = 0.10 * (_smooth((t - 0.08) / 0.08) - _smooth((t - 0.22) / 0.13))
        spread = self.sign * _smooth(t / 0.10)
        reach = 0.45 * spread - self.sign * 0.25 * _smooth((t - 0.15) / 0.22)
        # Small-angle roll estimate from the free-root quaternion and hip.
        level = -(2 * data.qpos[4] + data.qpos[7 + self.lead])
        self.target[self.lead:self.lead + 5] = (
            reach, back - bend / 2, bend, level, -back - bend / 2
        )
        self.target[self.trail] = -0.20 * spread
        self.target[self.trail + 3] = 0.20 * spread

        kp, kd = model.actuator_user.T
        torque = kp * (self.target - data.qpos[7:]) - kd * data.qvel[6:]
        # Dampen fore-aft sway around the new stance midpoint. The standing
        # centre of mass projects slightly ahead of the ankles.
        error = com[0] - (left[0] + right[0]) / 2 - 0.012
        correction = max(-25, min(40, 250 * error + 120 * velocity[0]))
        for hip in self.hips:
            torque[hip + 4] += correction
        np.clip(torque, *model.actuator_ctrlrange.T, out=data.ctrl)
