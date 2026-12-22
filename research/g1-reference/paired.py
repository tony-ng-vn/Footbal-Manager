"""Independent callback replay and paired probes. Run from the repository root."""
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
assert m.opt.timestep == .002 and m.opt.integrator == mj.mjtIntegrator.mjINT_EULER
default = m.keyframe("knees_bent").qpos[7:].copy()
assert m.keyframe(1).name == "knees_bent" and m.nu == 29
joints = m.actuator_trnid[:, 0]
assert np.all(m.actuator_trntype == mj.mjtTrn.mjTRN_JOINT)
assert np.array_equal(m.jnt_qposadr[joints], np.arange(7, 36))
assert np.array_equal(m.jnt_dofadr[joints], np.arange(6, 35))
opts = ort.SessionOptions()
opts.intra_op_num_threads = opts.inter_op_num_threads = 1
policy = ort.InferenceSession(str(root / "g1_policy.onnx"), opts, providers=["CPUExecutionProvider"])

# Absolute end steps. All stages score their last second.
walk = (1500, "walk", .8)
stop = (2500, "stop", 0.)
plans = {"walk": [walk], "hold": [(1500, "stop", 0.)], "brake": [walk, stop]}
for sign in (1, -1):
    plans[f"turn{sign:+}"] = [(1500, "turn", sign*.8)]
    plans[f"combined{sign:+}"] = [walk, stop, (3500, "turn", sign*.8)]


def trial(name, start, impulse):
    d = mj.MjData(m)
    mj.mj_resetDataKeyframe(m, d, 1)
    shoulder = d.body(("left" if impulse < 0 else "right") + "_shoulder_pitch_link")
    phase = np.array([0., np.pi])
    action = np.zeros(m.nu, np.float32)
    digest = sha256()
    scores = {}
    fall = None
    rotation = d.site("imu_in_pelvis").xmat.reshape(3, 3)
    vel = d.sensor("local_linvel_pelvis").data
    gyro = d.sensor("gyro_pelvis").data

    def control(model, data):
        nonlocal phase, action
        if i >= end - 500:
            headings.append(np.arctan2(rotation[1, 0], rotation[0, 0]))
        if (i+1) % 10:
            return
        obs = np.hstack([vel, gyro, rotation.T @ [0, 0, -1], command,
                         data.qpos[7:] - default, data.qvel[6:], action,
                         np.cos(phase), np.sin(phase)]).astype(np.float32)
        assert obs.shape == (103,)
        action = policy.run(["continuous_actions"], {"obs": obs[None]})[0][0]
        data.ctrl[:] = action * .5 + default
        phase = np.fmod(phase + 2*np.pi*1.5*.02 + np.pi, 2*np.pi) - np.pi
        if i >= end - 500:
            samples.append([vel[0], np.linalg.norm(vel[:2]), gyro[2],
                            np.linalg.norm(data.qvel[:2])])

    mj.set_mjcb_control(control)
    begin = 0
    try:
        for end, kind, target in plans[name]:
            command = [target if kind == "walk" else 0., 0., target if kind == "turn" else 0.]
            samples, headings = [], []
            for i in range(begin, end):
                if i == end - 500:
                    xy = d.qpos[:2].copy()
                if impulse and i == start:
                    assert fall is None
                shoulder.xfrc_applied[1] = impulse/.05 if start <= i < start+25 else 0.
                mj.mj_step(m, d)
                digest.update(d.qpos.tobytes() + d.qvel.tobytes() + d.ctrl.tobytes())
                if fall is None and (d.qpos[2] < .45 or rotation[2, 2] < .5):
                    fall = round(d.time, 3)
            assert len(samples) == 50 and len(headings) == 500
            vx, speed, yaw, root_speed = np.mean(samples, axis=0)
            actual = dict(walk=vx, stop=speed, turn=yaw)[kind]
            scores[kind] = dict(target=target, actual=actual, root_speed=root_speed,
                                drift=np.linalg.norm(d.qpos[:2]-xy),
                                heading=np.diff(np.unwrap(headings)).mean()/.002,
                                passed=bool(fall is None and abs(actual-target) <= .2))
            begin = end
    finally:
        mj.set_mjcb_control(None)
    assert not d.warning.number.any() and np.isfinite(d.qpos).all()
    return dict(plan=name, step=start, Ns=impulse, fall_s=fall, scores=scores,
                passed=all(v["passed"] for v in scores.values()), trace=digest.hexdigest())


def main():
    started = perf_counter()
    saved = json.loads((root / "results.json").read_text())
    original = [r for r in saved if r["controller"] == "onnx"]
    assert len(original) == 34
    replay = []
    for a, b in zip(original[::2], original[1::2]):
        row = trial("combined+1", round((a["start"] or 0)*500), a["Ns"])
        assert row["trace"] == a["trace"] == b["trace"]
        assert row["fall_s"] == a["fall_s"] and row["passed"] == a["passed"]
        for stage, metric in zip(("walk", "stop", "turn"), ("vx", "stop_speed", "yaw_rate")):
            assert abs(row["scores"][stage]["actual"]-a[metric]) < 1e-12
        assert abs(row["scores"]["stop"]["drift"]-a["stop_drift"]) < 1e-12
        assert abs(row["scores"]["turn"]["heading"]-a["heading_rate"]) < 1e-12
        replay.append(row)
    print("Matched", len(replay))
    fresh = {}
    for name in plans:
        base = trial(name, 0, 0)
        rows = [trial(name, t, j) for t in (470, 637, 980, 1147) for j in (-8, 8, -16, 16)]
        fresh[name] = [base, *rows]
        print(name, base["scores"], "falls", sum(r["fall_s"] is not None for r in rows),
              "losses", sum(base["passed"] and not r["passed"] for r in rows),
              "rescues", sum(not base["passed"] and r["passed"] for r in rows))
    out = root / "followup"
    out.mkdir(exist_ok=True)
    elapsed = perf_counter()-started
    (out / "paired.json").write_text(json.dumps(dict(replay=replay, fresh=fresh, seconds=elapsed),
                                                indent=2, allow_nan=False)+"\n")
    print(elapsed)


if __name__ == "__main__":
    main()
