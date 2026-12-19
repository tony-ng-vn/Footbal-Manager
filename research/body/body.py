"""Headless, free-standing player. +x forward, +y left, +z up, SI units."""

from pathlib import Path

import mujoco as mj
import numpy as np


def make_model() -> mj.MjModel:
    return mj.MjModel.from_xml_path(str(Path(__file__).with_name("player.xml")))


def reset(model: mj.MjModel) -> mj.MjData:
    """Create a fresh state at the model's default stance."""
    data = mj.MjData(model)
    mj.mj_forward(model, data)
    return data


def control(model: mj.MjModel, data: mj.MjData) -> None:
    """Run once before each mj_step. Only the hinges receive torque."""
    # After the free root, hinges and unit-gear motors share the same order.
    kp, kd = model.actuator_user.T
    torque = kp * (model.qpos0[7:] - data.qpos[7:]) - kd * data.qvel[6:]
    np.clip(torque, *model.actuator_ctrlrange.T, out=data.ctrl)


def push(model: mj.MjModel, data: mj.MjData, impulse: float) -> None:
    """Apply a signed lateral (+y) impulse in N s at the right shoulder."""
    # Refresh the mass factorization and shoulder position after mj_step.
    mj.mj_forward(model, data)
    momentum = np.zeros((1, model.nv))
    shoulder = data.body("right_upper_arm").xpos
    mj.mj_applyFT(model, data, [0, impulse, 0], np.zeros(3), shoulder,
                  model.body("chest").id, momentum[0])
    # M Δv = Jᵀ impulse. Ground reaction is resolved by the next step.
    delta = np.empty_like(momentum)
    mj.mj_solveM(model, data, delta, momentum)
    data.qvel[:] += delta[0]
    mj.mj_forward(model, data)
