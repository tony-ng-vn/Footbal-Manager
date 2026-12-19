"""Fit exported CMU marker trajectories to the free-root player, offline.

Run from the repository root after node research/mocap/inspect.mjs --export.
Saved targets are body-origin observations after anatomical and stance
adjustments, in metres. The fit is kinematic, with no ground reaction forces.
"""

import json
from pathlib import Path

import mujoco as mj
import numpy as np

import body


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def _ankle(times, ankle, toe, height):
    """Estimate pitch relative to quiet stance and suppress planted-foot drift."""
    speed = np.linalg.norm(np.gradient(ankle, times, axis=0), axis=1)
    quiet = (speed < 0.22) & (ankle[:, 2] < height + 0.025)
    # Freeze only sustained quiet intervals. Blend in and out to avoid jumps.
    edges = np.flatnonzero(np.diff(np.r_[False, quiet, False]))
    for start, end in edges.reshape(-1, 2):
        t = times[start:end]
        if t[-1] - t[0] < 0.08:
            continue
        blend = np.minimum(t - t[0], t[-1] - t).clip(0, 0.1) / 0.1
        xy = ankle[start:end, :2]
        xy += blend[:, None] * (np.median(xy, axis=0) - xy)
    pitch = np.arctan2(-toe[:, 2], np.linalg.norm(toe[:, :2], axis=1))
    pitch -= np.median(pitch[quiet]) if quiet.any() else 0.29
    # A foot end site sits below the ankle even when the foot is flat.
    lift = (ankle[:, 2] - height - 0.012).clip(min=0)
    pitch *= np.minimum(lift / 0.07, 1)
    ankle[:, 2] = height + lift
    forward = np.column_stack((_unit(toe[:, :2]) * np.cos(pitch[:, None]), -np.sin(pitch)))
    lateral = _unit(np.cross([0, 0, 1], forward))
    return forward, lateral


def _markers(model, clip):
    # The BVH reference and transition frames are not part of the movement.
    times = np.asarray(clip["times"])
    start = np.searchsorted(times, 0.25 - 1e-6)
    times = times[start:] - times[start]
    def length(name):
        return np.linalg.norm(model.body(name).pos)

    scale = (length("left_shin") + length("left_foot")) / clip["legLength"]
    # Proper rotation: source +Z forward, +X left, +Y up. Face +X initially.
    src = {k: np.asarray(v)[start:, [2, 0, 1]] * scale for k, v in clip["joints"].items()}
    left = src["lThigh"][0] - src["rThigh"][0]
    left[2] = 0
    left = _unit(left)
    axes = np.column_stack((np.cross(left, [0, 0, 1]), left, [0, 0, 1]))
    origin = (src["lThigh"][0] + src["rThigh"][0]) / 2
    sole = model.geom("left_sole")
    height = sole.size[2] - sole.pos[2]
    origin[2] = np.percentile(np.r_[src["lFoot"][:, 2], src["rFoot"][:, 2]], 5) - height
    s = {k: (v - origin) @ axes for k, v in src.items()}

    pelvis = (s["lThigh"] + s["rThigh"]) / 2
    hip_axis = _unit(s["lThigh"] - s["rThigh"])
    shoulder_axis = _unit(s["lShldr"] - s["rShldr"])
    spine = _unit(s["neck"] - pelvis)
    chest = pelvis + length("chest") * spine
    positions = {"pelvis": pelvis, "chest": chest, "head": chest + length("head") * spine}
    eyes = (s["leftEye"] + s["rightEye"]) / 2
    # Additional direction observations resolve joints that rotate a terminal
    # segment without moving its origin. Each tuple is (body, local axis, goal).
    directions = [("head", 0, _unit(eyes - s["head"] - [0, 0, 0.085]))]
    # CMU records ankles but no boot width. Preserve foot paths by a
    # constant lateral offset when their closest spacing cannot fit both
    # boxes. Allow room for toe-out by including half a boot width of margin.
    gap = np.min(np.linalg.norm(s["lFoot"] - s["rFoot"], axis=1))
    widening = max(0, 3 * sole.size[1] - gap) / 2
    for side in ("left", "right"):
        key = side[0]
        shoulder = model.body(side + "_upper_arm").pos
        arm = chest + shoulder[2] * spine + shoulder[1] * shoulder_axis
        elbow = arm + length(side + "_forearm") * _unit(s[key + "ForeArm"] - s[key + "Shldr"])
        hand = elbow + length(side + "_hand") * _unit(s[key + "Hand"] - s[key + "ForeArm"])
        positions[side + "_upper_arm"] = arm
        positions[side + "_forearm"] = elbow
        positions[side + "_hand"] = hand
        directions.append((side + "_hand", 2, _unit(s[key + "Hand"] - s[key + "Mid1"])))

        hip = pelvis + model.body(side + "_thigh").pos[1] * hip_axis
        ankle = s[key + "Foot"].copy()
        toe = s[key + "Toe"] - ankle
        forward, lateral = _ankle(times, ankle, toe, height)
        ankle[:, 1] += widening if side == "left" else -widening
        directions.extend([(side + "_foot", 0, forward), (side + "_foot", 1, lateral)])
        # Different femur/tibia proportions. Estimate the knee from each
        # endpoint along the observed bones, then reconcile both estimates.
        thigh = _unit(s[key + "Shin"] - s[key + "Thigh"])
        shin = _unit(s[key + "Shin"] - s[key + "Foot"])
        knee = (hip + length(side + "_shin") * thigh + ankle + length(side + "_foot") * shin) / 2
        positions[side + "_thigh"] = hip
        positions[side + "_shin"] = knee
        positions[side + "_foot"] = ankle
    return times, positions, directions


def _avoid_overlap(model, data, lhs, rhs):
    """Linearize separation along self-contact normals, excluding the pitch."""
    active = False
    first = np.empty((3, model.nv))
    second = np.empty_like(first)
    for contact in data.contact:
        a, b = model.geom_bodyid[contact.geom]
        if not a or not b:
            continue
        mj.mj_jac(model, data, first, None, contact.pos, a)
        mj.mj_jac(model, data, second, None, contact.pos, b)
        active = True
        row = contact.frame[:3] @ (second - first)
        lhs += 64 * np.outer(row, row)
        rhs += 64 * row * (0.001 - contact.dist)
    return active


def retarget(model: mj.MjModel, clip: dict) -> dict:
    """Damped, warm-started IK for a player with the player.xml body layout."""
    times, positions, directions = _markers(model, clip)
    names = np.array(list(positions))
    ids = [model.body(name).id for name in names]
    targets = np.stack(list(positions.values()), axis=1)
    weights = np.array([4 if name.endswith("_foot") else 1 for name in names])
    axes = [(list(names).index(name), axis, goal) for name, axis, goal in directions]
    soles = [model.geom(side + "_sole") for side in ("left", "right")]

    ankle_height = soles[0].size[2] - soles[0].pos[2]
    hinges = np.arange(6, model.nv)
    data = body.reset(model)
    data.qpos[:3] = positions["pelvis"][0]
    sequence = np.empty((len(times), model.nq))
    jac = np.empty((len(ids) + len(axes), 3, model.nv))
    residual = np.empty(jac.shape[:2])
    J = jac.reshape(-1, model.nv)
    temporal = np.array([0.06 if "ankle" in model.joint(j).name else 0.006
                        for j in range(1, model.njnt)])
    for frame, goal in enumerate(targets):
        # A heuristic angular slew cap guards against isolated IK branch
        # changes, particularly when the toe changes direction rapidly.
        lower, upper = model.jnt_range[1:].T
        if frame:
            step = 20.0 * (times[frame] - times[frame - 1])
            lower = np.maximum(lower, data.qpos[7:] - step)
            upper = np.minimum(upper, data.qpos[7:] + step)
        previous = data.qpos[7:].copy()
        # Penalise frame-to-frame hinge changes as well as each solver step.
        smooth = temporal if frame else 0.0
        for _ in range(5 if frame else 30):
            mj.mj_fwdPosition(model, data)
            residual[:len(ids)] = (goal - data.xpos[ids]) * weights[:, None]
            for j, idx in enumerate(ids):
                mj.mj_jacBody(model, data, jac[j], None, idx)
                jac[j] *= weights[j]
            for j, (k, axis, target) in enumerate(axes, len(ids)):
                idx = ids[k]
                # Difference of two point Jacobians gives an axis Jacobian.
                vector = data.xmat[idx, axis::3]
                mj.mj_jac(model, data, jac[j], None, data.xpos[idx] + vector, idx)
                jac[j] -= jac[k] / weights[k]
                weight = 0.16 if axis == 0 else 0.09
                jac[j] *= weight
                residual[j] = weight * (target[frame] - vector)
                if names[k].endswith("_foot"):
                    # Keep the sole level in stance without fixing its yaw.
                    factor = 1 + 3 * max(0, 1 - (goal[k, 2] - ankle_height) / 0.025)
                    jac[j, 2] *= factor
                    residual[j, 2] *= factor
            lhs = J.T @ J
            rhs = J.T @ residual.ravel()
            lhs.flat[::model.nv + 1] += 0.002
            lhs[hinges, hinges] += smooth
            rhs[6:] += smooth * (previous - data.qpos[7:])
            _avoid_overlap(model, data, lhs, rhs)
            delta = np.linalg.solve(lhs, rhs)
            mj.mj_integratePos(model, data.qpos, delta, min(1, 0.25 / max(abs(delta).max(), 1e-9)))
            np.clip(data.qpos[7:], lower, upper, out=data.qpos[7:])

        # A final fit step can create a new contact. Resolve remaining
        # self-overlap with the same least-squares metric, without pulling
        # toward the inconsistent marker observations again.
        for _ in range(5):
            mj.mj_fwdPosition(model, data)
            correction = np.zeros(model.nv)
            metric = lhs.copy()
            if not _avoid_overlap(model, data, metric, correction):
                break
            mj.mj_integratePos(model, data.qpos, np.linalg.solve(metric, correction), 1.0)
            np.clip(data.qpos[7:], lower, upper, out=data.qpos[7:])

        # Remove any floor penetration using the actual oriented box corners.
        mj.mj_kinematics(model, data)
        lowest = min(data.xpos[g.bodyid[0], 2] + data.xmat[g.bodyid[0], 6:] @ g.pos
                     - abs(data.xmat[g.bodyid[0], 6:]) @ g.size for g in soles)
        data.qpos[2] -= min(lowest, 0)
        sequence[frame] = data.qpos
    return dict(times=times, qpos=sequence, targets=targets, names=names)


if __name__ == "__main__":
    directory = Path("artifacts/mocap")
    model = body.make_model()
    for clip_id in ("83_66", "83_55", "10_01", "11_01"):
        source = directory / f"{clip_id}.json"
        result = retarget(model, json.loads(source.read_text()))
        np.savez_compressed(source.with_suffix(".npz"), **result)
        print(source.stem, len(result["times"]), "frames")
