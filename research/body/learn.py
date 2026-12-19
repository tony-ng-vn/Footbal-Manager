"""CPU experiment. Run research/.venv/bin/python research/body/learn.py from the repo root.

Fit four feedback gains on simulated shoulder pushes. Both controllers use the
same standing posture, contacts and torque caps. The policy senses chest roll
and angular velocity with no noise or delay. It never sees the trial settings.
"""

from math import acos, degrees, isclose, sqrt
from statistics import mean
from time import perf_counter
from typing import NamedTuple

import mujoco as mj
import numpy as np

import body

SEED = 42
ROUNDS = 16
WINDOW = 1.6  # seconds after impulse
FALL_HEIGHT = 0.65  # metres, provisional failure threshold for this player
# (signed lateral impulse in N s, onset in s)
TRAIN = ((-12, .35), (12, .35), (-28, .35), (28, .35))
HELD_OUT = ((-7, .25), (7, .25), (-21, .50), (21, .50), (-31, .65), (31, .65), (-38, .55), (38, .55))


class Result(NamedTuple):
    tilt: float  # RMS degrees from upright
    height: float  # minimum pelvis height in m
    torque: float  # RMS across time and all motors, N m


def feedback(model, gains):
    """Share one pair of gains per joint type across both legs."""
    weights = np.zeros((model.nu, 2))
    for motor, (joint, _) in enumerate(model.actuator_trnid):
        name = model.joint(joint).name
        if name.endswith("_hip_roll"):
            weights[motor] = gains[0]
        elif name.endswith("_ankle_roll"):
            weights[motor] = gains[1]
    return weights


def control(model, data, weights):
    """Call between mj_step1 and mj_step2 so the chest sensors are current."""
    body.control(model, data)
    chest = data.body("chest")
    # Vertical component of the chest's lateral axis ≈ roll in radians near
    # upright. Project angular velocity onto its forward axis (rad/s).
    roll = chest.xmat[7]
    rate = chest.xmat[::3] @ chest.cvel[:3]
    data.ctrl[:] += weights @ (roll, rate)
    np.clip(data.ctrl, *model.actuator_ctrlrange.T, out=data.ctrl)


def trial(model, weights, impulse, onset, window=WINDOW):
    data = body.reset(model)
    start = round(onset / model.opt.timestep)
    samples = round(window / model.opt.timestep)
    chest = data.body("chest")
    tilt_sq = torque_sq = 0.0
    height = data.qpos[2]
    for step in range(start + samples):
        if step == start and impulse:
            body.push(model, data, impulse)
        mj.mj_step1(model, data)
        control(model, data, weights)
        mj.mj_step2(model, data)
        if step >= start:
            # xmat is the attitude measured at step1. Torque is applied at step2.
            tilt_sq += degrees(acos(np.clip(chest.xmat[8], -1, 1))) ** 2
            height = min(height, data.qpos[2])
            torque_sq += data.actuator_force @ data.actuator_force
    if not isclose(data.time, (start + samples) * model.opt.timestep):
        raise RuntimeError("Simulation clock diverged")
    return Result(sqrt(tilt_sq / samples), height, sqrt(torque_sq / (samples * model.nu)))


def loss(model, gains):
    # Cost in degrees. A low pelvis incurs a 90° penalty even if the chest
    # remains vertical. Torque is monitored separately.
    weights = feedback(model, gains)
    results = (trial(model, weights, *case) for case in TRAIN)
    return mean(r.tilt + 90 * (r.height < FALL_HEIGHT) for r in results)


def train(model):
    rng = np.random.default_rng(SEED)
    gains = np.zeros((2, 2))
    initial = best = loss(model, gains)
    for scale in np.geomspace(1, .1, ROUNDS):
        # Try both signs of a random change in N m/rad and N m s/rad.
        delta = rng.normal(size=gains.shape) * [300, 30] * scale
        for candidate in (gains + delta, gains - delta):
            score = loss(model, candidate)
            if score < best:
                gains, best = candidate, score
    return gains, initial, best


def report(model, gains, window):
    print(f"Held-out pushes, {window:g} s after onset. Baseline → learned")
    print("  N s   time    RMS tilt (°)    min pelvis (m)    RMS torque (N m)")
    baseline = feedback(model, np.zeros_like(gains))
    learned = feedback(model, gains)
    pairs = []
    for impulse, onset in (*HELD_OUT, (0, .50)):
        a, b = (trial(model, w, impulse, onset, window) for w in (baseline, learned))
        print(f"{impulse:+5}  {onset:.2f}   {a.tilt:6.2f} → {b.tilt:5.2f}"
              f"   {a.height:5.3f} → {b.height:5.3f}     {a.torque:5.2f} → {b.torque:5.2f}")
        if impulse:
            pairs.append((a, b))
    for name, results in zip(("Baseline", "Learned"), zip(*pairs)):
        falls = sum(r.height < FALL_HEIGHT for r in results)
        print(f"{name} mean excluding quiet stance: {mean(r.tilt for r in results):.3f}°,"
              f" {falls}/{len(results)} below {FALL_HEIGHT:g} m,"
              f" {mean(r.torque for r in results):.3f} N m")


def main():
    model = body.make_model()
    print(f"Seed {SEED}, training pushes (N s, s) {TRAIN}", flush=True)
    start = perf_counter()
    gains, initial, best = train(model)
    print(f"Training took {perf_counter() - start:.2f} s. Loss {initial:.3f} → {best:.3f}")
    print("Hip and ankle gains [roll, rate]", gains.tolist())
    report(model, gains, WINDOW)
    report(model, gains, 5.0)  # Check for falls delayed beyond the training window.


if __name__ == "__main__":
    main()
