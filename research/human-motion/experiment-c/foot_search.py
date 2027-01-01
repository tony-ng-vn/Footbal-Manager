"""Optional one-shot recovery search after the planned swing. No access to the trial schedule."""
from copy import copy, deepcopy
from time import perf_counter

import mujoco as mj
import numpy as np

from recovery import _smooth


def apply(model, data, policy, elapsed, action):
    """Offset the existing trailing leg request, then release it to the stance servo."""
    if not action or elapsed < action[0] or elapsed >= action[0] + .78:
        return
    delay, bend, reach = action
    t = elapsed - delay
    shortening = bend * (_smooth(t/.08) - _smooth((t-.10)/.15))
    pitch = reach * (_smooth(t/.16) - _smooth((t-.30)/.48))
    for i, delta in ((policy.trail+1, pitch-shortening/2),
                     (policy.trail+2, shortening), (policy.trail+4, -pitch-shortening/2)):
        torque = data.ctrl[i] + model.actuator_user[i, 0]*delta
        lo, hi = model.actuator_ctrlrange[i]
        data.ctrl[i] = min(hi, max(lo, torque))


def forecast(model, current, policy, action):
    # Called between step1 and step2. Simulate a private state with no future impulses.
    d, servo = copy(current), deepcopy(policy)
    dt = model.opt.timestep
    for k in range(round(2.2/dt)):
        if k:
            mj.mj_step1(model, d)
            servo.control(model, d)
        apply(model, d, servo, k*dt, action)
        mj.mj_step2(model, d)
    mj.mj_step1(model, d)
    # Prefer low terminal tilt and translation speed with an upright pelvis.
    lead = policy.feet[0 if policy.sign == 1 else 1]
    drift = d.xpos[lead] - current.xpos[lead]
    return float((1-d.body("chest").xmat[8])/.01 + np.sum(d.qvel[:3]**2)/.04
                 + np.dot(drift, drift)/.04 + (max(0., .92-d.qpos[2])/.05)**2)


def choose(model, data, policy):
    start = perf_counter()
    costs = [forecast(model, data, policy, None)]
    actions = [None]
    if costs[0] > 1:
        # The sagittal axis rotates with the feet. A positive pitch draws the foot back.
        forward = data.xmat[policy.feet, :6:3].mean(axis=0)
        mid = data.xpos[policy.feet, :2].mean(axis=0)
        com = data.subtree_com[policy.root]
        vel = data.subtree_linvel[policy.root]
        projection = com[:2] + vel[:2]*np.sqrt(com[2]/-model.opt.gravity[2])
        direction = 1 if (projection-mid) @ forward < 0 else -1
        for delay in (0., .10):
            for bend in (.2, .5):
                for pitch in (.08, .18, .28):
                    candidate = (delay, bend, direction*pitch)
                    actions.append(candidate)
                    costs.append(forecast(model, data, policy, candidate))
    winner = int(np.argmin(costs))
    return actions[winner], dict(forecast_cost=costs, choice=winner, action=actions[winner],
                                 search_ms=1000*(perf_counter()-start))
