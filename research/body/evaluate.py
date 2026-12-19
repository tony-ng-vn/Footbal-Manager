"""Paired shoulder trials. Reserve fresh cases before changing a tested policy."""
from math import acos, degrees, isclose, sqrt
from time import process_time
from typing import NamedTuple

import mujoco as mj
import numpy as np

import body
from learn import FALL_HEIGHT
from recovery import Recovery

# Prespecified here before evaluating the candidate. Zero is a sanity check.
CASES = ((0, .326), *((sign * size, at) for size, at in (
    (6.5, .332), (24.5, .458), (29.5, .516), (33.5, .694), (35.5, .382), (40.5, .566)
) for sign in (-1, 1)))


class Result(NamedTuple):
    state: str
    peak: float
    tail: float
    height: float
    step: float
    torque: float


def longest_step(trace, half_size, dt):
    """Horizontal sole-centre travel from lift to touchdown, excluding slide.

    For a box above a flat plane the lowest corner is its centre height minus
    the sum of each projected half-extent. Only complete flights count.
    """
    bottom = trace[:, 2] - np.abs(trace[:, 3:]) @ half_size
    air = bottom > 0
    takeoffs = np.flatnonzero(~air[:-1] & air[1:])
    landings = np.flatnonzero(air[:-1] & ~air[1:]) + 1
    longest = 0.0
    for start in takeoffs:
        end = landings[landings > start]
        if end.size == 0:
            break
        stop = end[0]
        if (stop - start - 1) * dt >= .040 and bottom[start:stop].max() >= .01:
            distance = np.linalg.norm(trace[stop, :2] - trace[start, :2])
            if distance >= .03:
                longest = max(longest, distance)
    return longest


def trial(model, policy, impulse, onset):
    data = body.reset(model)
    dt = model.opt.timestep
    start, samples = round(onset / dt), round(5 / dt)
    tail_start = samples - round(.5 / dt)
    chest = data.body("chest")
    soles = [data.geom(side + "_sole") for side in ("left", "right")]
    traces = np.empty((2, samples + 1, 6))
    peak = tail = speed = effort = 0.
    low = tail_low = float("inf")
    upright = samples + 1
    # Sample at step1 so orientation and the integrated pose share a timestamp.
    for k in range(-start, samples + 1):
        if k == 0 and impulse:
            body.push(model, data, impulse)
        mj.mj_step1(model, data)
        if k >= 0:
            tilt = degrees(acos(max(-1., min(1., chest.xmat[8]))))
            peak = max(peak, tilt)
            low = min(low, data.qpos[2])
            if low < FALL_HEIGHT:
                upright = min(upright, k)
            if k >= tail_start:
                tail = max(tail, tilt)
                tail_low = min(tail_low, data.qpos[2])
                speed = max(speed, np.linalg.norm(data.qvel[:3]))
            for trace, sole in zip(traces, soles):
                trace[k, :3] = sole.xpos
                trace[k, 3:] = sole.xmat[6:9]
        if k == samples:
            break
        policy(model, data)
        mj.mj_step2(model, data)
        if k >= 0:
            effort += data.actuator_force @ data.actuator_force

    if not isclose(data.time, (start + samples) * dt) or not np.isfinite(effort):
        raise RuntimeError("Simulation diverged")
    step = max(longest_step(trace[:upright], model.geom_size[sole.id], dt)
               for trace, sole in zip(traces, soles))
    stable = tail <= 8 and tail_low >= .85 and speed <= .20
    state = "fell" if low < FALL_HEIGHT else "stable" if stable else "moving"
    return Result(state, peak, tail, low, step, sqrt(effort / (samples * model.nu)))


def main():
    model = body.make_model()
    print(f"5 s after push. Stable: pelvis never below {FALL_HEIGHT:g} m and final 0.5 s")
    print("tilt ≤8°, pelvis ≥0.85 m, pelvis speed ≤0.20 m/s.")
    print("Step: longest pre-fall lift-to-landing travel (≥3 cm, ≥1 cm clearance, ≥40 ms airborne).")
    print(" N·s   time   policy    result    peak° tail° pelvis_m step_cm RMS_N·m")
    start = process_time()
    counts = {"stance": [], "recovery": []}
    for impulse, onset in CASES:
        for label, control in (("stance", body.control), ("recovery", Recovery(model).control)):
            r = trial(model, control, impulse, onset)
            counts[label].append(r)
            print(f"{impulse:+5.1f}  {onset:.3f}  {label:8}  {r.state:6}  {r.peak:6.1f}"
                  f" {r.tail:5.1f}  {r.height:6.3f}   {100*r.step:5.1f}   {r.torque:5.1f}")
    for label, results in counts.items():
        pushed = results[1:]
        stable = sum(r.state == "stable" for r in pushed)
        steps = sum(r.state == "stable" and r.step > 0 for r in pushed)
        print(f"{label}: {stable}/{len(pushed)} pushes stable, {steps} with a step")
    print(f"CPU including diagnostics: {process_time()-start:.2f} s")


if __name__ == "__main__":
    main()
