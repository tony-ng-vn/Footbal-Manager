"""Single-body CPU probe. Run from the repository root."""
from hashlib import sha256
from pathlib import Path
from time import perf_counter
import json

import mujoco as mj
import numpy as np
import onnxruntime as ort

root = Path("artifacts/g1-reference")
assets = {p.name: p.read_bytes() for p in root.iterdir() if p.suffix in (".xml", ".STL")}
m = mj.MjModel.from_xml_path(str(root / "scene_mjx_feetonly_flat_terrain.xml"), assets=assets)
assert m.nu == 29 and m.opt.timestep == .002 and m.keyframe(1).name == "knees_bent"
assert m.opt.integrator == mj.mjtIntegrator.mjINT_EULER
default = m.keyframe(1).qpos[7:].copy()
assert np.array_equal(default, m.keyframe(1).ctrl)
options = ort.SessionOptions()
options.intra_op_num_threads = options.inter_op_num_threads = 1
policy = ort.InferenceSession(str(root / "g1_policy.onnx"), options,
                              providers=["CPUExecutionProvider"])
floor = m.geom("floor").id
feet = {m.geom(s + "_foot").id for s in ("left", "right")}


def trial(active, start, impulse):
    d = mj.MjData(m)
    mj.mj_resetDataKeyframe(m, d, 1)
    shoulder = d.body(("left" if impulse < 0 else "right") + "_shoulder_pitch_link")
    phase = np.array([0., np.pi])
    action = np.zeros(m.nu, np.float32)
    digest = sha256()
    samples = [[], [], []]
    slip = []
    force = np.empty(6)
    jac = np.empty((3, m.nv))
    fall = None
    pulse_steps = 0
    peak_lateral = 0.
    stop_xy = []
    heading = []
    upright_at_push = None
    started = perf_counter()
    for i in range(3500):
        # Euler split places the policy at the original control callback.
        mj.mj_step1(m, d)
        vel = d.sensor("local_linvel_pelvis").data
        gyro = d.sensor("gyro_pelvis").data
        up = d.site("imu_in_pelvis").xmat.reshape(3, 3)[2]
        stage = 0 if i < 1500 else 1 if i < 2500 else 2
        command = ((.8, 0, 0), (0, 0, 0), (0, 0, .8))[stage]
        if active and i % 10 == 9:
            obs = np.hstack((vel, gyro, -up, command, d.qpos[7:] - default,
                             d.qvel[6:], action, np.cos(phase), np.sin(phase)))
            action = policy.run(["continuous_actions"], {"obs": obs[None].astype("f")})[0][0]
            d.ctrl[:] = default + .5 * action
            phase = np.fmod(phase + 2*np.pi*1.5*.02 + np.pi, 2*np.pi) - np.pi
        if impulse and i == start:
            upright_at_push = fall is None
        if i in (2000, 2500):
            stop_xy.append(d.qpos[:2].copy())
        if i >= 3000:
            rot = d.site("imu_in_pelvis").xmat.reshape(3, 3)
            heading.append(np.arctan2(rot[1, 0], rot[0, 0]))
        pushing = start <= i < start + 25 and impulse != 0
        shoulder.xfrc_applied[1] = impulse / .05 if pushing else 0.
        pulse_steps += int(pushing)
        if i % 10 == 9:
            if i >= (1000, 2000, 3000)[stage]:
                samples[stage].append([*vel[:2], gyro[2]])
            if (start if impulse else 750) <= i < 1500 and fall is None:
                peak_lateral = max(peak_lateral, abs(float(vel[1])))
        before = d.qvel.copy()
        mj.mj_step2(m, d)
        digest.update(d.qpos.tobytes() + d.qvel.tobytes() + d.ctrl.tobytes())
        if fall is None:
            for j, contact in enumerate(d.contact):
                a, b = map(int, contact.geom)
                foot = b if a == floor else a if b == floor else -1
                if foot in feet:
                    mj.mj_contactForce(m, d, j, force)
                    if force[0] > 5:
                        mj.mj_jac(m, d, jac, None, contact.pos, m.geom_bodyid[foot])
                        slip.append(np.linalg.norm(jac[:2] @ before))
            if d.qpos[2] < .45 or up[2] < .5:
                fall = round(d.time, 3)
    elapsed = perf_counter() - started
    assert not d.warning.number.any() and np.isfinite(d.qpos).all()
    assert pulse_steps == (25 if impulse else 0)
    walk, stop, turn = map(np.asarray, samples)
    speed = np.linalg.norm(stop[:, :2], axis=1).mean()
    vx, yaw = walk[:, 0].mean(), turn[:, 2].mean()
    passed = fall is None and abs(vx-.8) <= .2 and speed <= .2 and abs(yaw-.8) <= .2
    return dict(controller="onnx" if active else "fixed", start=start/500 if impulse else None,
                Ns=impulse, fall_s=fall, passed=bool(passed), peak_abs_vy=peak_lateral,
                vx=vx, stop_speed=speed, yaw_rate=yaw, slip_mean=np.mean(slip),
                slip_p95=np.percentile(slip, 95), contacts=len(slip),
                upright_at_push=upright_at_push, stop_drift=np.linalg.norm(stop_xy[1]-stop_xy[0]),
                heading_rate=np.diff(np.unwrap(heading)).mean() / .002,
                trace=digest.hexdigest(), seconds=elapsed)


rows = []
for active in (False, True):
    for start, impulse in [(0, 0)] + [(t, j) for t in (750, 835, 300, 385) for j in (-8, 8, -16, 16)]:
        pair = [trial(active, start, impulse) for _ in range(2)]
        assert pair[0]["trace"] == pair[1]["trace"]
        rows.extend(pair)
        print(*(round(v, 3) if isinstance(v, float) else v for v in list(pair[0].values())[:11]))
    group = rows[-34:]
    print("elapsed", sum(r["seconds"] for r in group))
(root / "results.json").write_text(json.dumps(rows, indent=2, allow_nan=False) + "\n")
