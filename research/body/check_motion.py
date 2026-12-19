"""Screen fitted poses via forward kinematics. Run from the repository root."""
from itertools import product
from pathlib import Path

import mujoco as mj
import numpy as np

import body


def rms_cm(delta):
    return 100 * np.sqrt(np.mean(np.sum(delta**2, axis=-1)))


def floor_stats(corners, dt):
    # Sliding proxy: minimum XY travel among sole corners continuously within
    # 1 cm of the plane over 100 ms. A planted pivot can have a stationary toe.
    n = max(1, round(.1 / dt))
    near = np.abs(corners[..., 2]) <= .01
    low = np.lib.stride_tricks.sliding_window_view(near, n + 1, axis=0).all(axis=-1)
    travel = np.linalg.norm(corners[n:, ..., :2] - corners[:-n, ..., :2], axis=-1)
    least = np.where(low, travel, np.inf).min(axis=-1)
    eligible = least[np.isfinite(least)]
    drift = f"{100 * np.percentile(eligible, 95):.2f}/{100 * eligible.max():.2f}" if eligible.size else "n/a"
    depth = max(0., -100 * corners[..., 2].min())
    return f"penetration {depth:.2f} cm, near-floor drift {drift} cm"


def check(model, path):
    with np.load(path) as clip:
        t, q, target = (clip[k] for k in ("times", "qpos", "targets"))
        names = clip["names"].astype(str).tolist()
    if t.ndim != 1 or len(t) < 2 or q.shape != (len(t), model.nq) or target.shape != (len(t), len(names), 3):
        raise ValueError(f"{path}: malformed arrays")
    if not all(np.isfinite(a).all() for a in (q, target, t)) or np.any(np.diff(t) <= 0):
        raise ValueError(f"{path}: non-finite values or unordered frames")
    if not np.allclose(np.linalg.norm(q[:, 3:7], axis=1), 1, atol=1e-6, rtol=0):
        raise ValueError(f"{path}: non-unit root quaternion")
    low, high = model.jnt_range[1:].T
    if np.any((q[:, 7:] < low - 1e-6) | (q[:, 7:] > high + 1e-6)):
        raise ValueError(f"{path}: beyond hinge limits")

    data = mj.MjData(model)
    indices = [model.body(name).id for name in names]
    feet = [names.index(side + "_foot") for side in ("left", "right")]
    soles = [model.geom(side + "_sole").id for side in ("left", "right")]
    offsets = np.array(list(product((-1, 1), repeat=3))) * model.geom_size[soles, None]
    fitted = np.empty_like(target)
    corners = np.empty((len(t), 2, 8, 3))
    ground = model.geom("ground").id
    overlap, pair = 0., ""
    for i, pose in enumerate(q):
        data.qpos[:] = pose
        mj.mj_forward(model, data)
        for contact in data.contact:
            if ground not in contact.geom and -contact.dist > overlap:
                overlap = -contact.dist
                pair = " " + "/".join(model.body(model.geom_bodyid[g]).name for g in contact.geom)
        fitted[i] = data.xpos[indices]
        rotations = data.geom_xmat[soles].reshape(2, 3, 3)
        corners[i] = data.geom_xpos[soles, None] + offsets @ rotations.transpose(0, 2, 1)

    dt = np.median(np.diff(t))
    error = fitted - target
    ankles = rms_cm(error[:, feet])
    if ankles >= rms_cm(fitted[:, feet] - target[:, feet[::-1]]):
        raise ValueError(f"{path}: swapped ankles fit as well or better")
    print(f"{path.stem} ({len(t)} frames) RMS all {rms_cm(error):.2f} cm, ankles {ankles:.2f} cm,"
          f" {floor_stats(corners, dt)}")
    jumps = np.abs(np.diff(q[:, 7:], axis=0))
    frame, hinge = np.unravel_index(jumps.argmax(), jumps.shape)
    print(f"  max self-overlap {100*overlap:.2f} cm{pair}, largest hinge change "
          f"{np.degrees(jumps[frame, hinge]):.2f}° {model.joint(hinge+1).name} at {t[frame]:.3f} s")
    for label, motion in (("target", target), ("fit", fitted)):
        y = motion[:, names.index("pelvis"), 1]  # Initial +Y is anatomical left.
        n = max(1, round(.05 / dt))
        speeds = np.linalg.norm(motion[n:, feet] - motion[:-n, feet], axis=-1) / (t[n:] - t[:-n])[:, None]
        left, right = speeds.max(axis=0)
        print(f"  {label:6} pelvis ΔY {y[-1]-y[0]:+.2f} m, peak ankle speed L/R {left:.2f}/{right:.2f} m/s")


if __name__ == "__main__":
    rig = body.make_model()
    print("RMS vs adjusted markers. Peak speeds use 50 ms intervals.")
    print("Max sole penetration and p95/max 100 ms drift within 1 cm of floor. Contact unverified.")
    for clip_id in ("83_66", "83_55", "10_01", "11_01"):
        check(rig, Path("artifacts/mocap") / f"{clip_id}.npz")
