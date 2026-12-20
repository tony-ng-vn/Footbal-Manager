"""Package the four research fits for frame inspection. Run after body/retarget.py."""

import json
from pathlib import Path
import struct
import sys

import mujoco as mj
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "body"))
from body import make_model
from preview_motion import CLIPS, OUT


# A research "body" starts at its pivot. The head rotates at the base of
# the neck. Only the long bones need a correction between neutral stances.
BONES = {"pelvis": "Hips", "chest": "Spine", "head": "Neck"}
for side in ("left", "right"):
    for source, target in (("upper_arm", "Arm"), ("forearm", "ForeArm"), ("hand", "Hand"),
                           ("thigh", "UpLeg"), ("shin", "Leg"), ("foot", "Foot")):
        BONES[f"{side}_{source}"] = side.title() + target


def pack():
    model = make_model()
    data = mj.MjData(model)
    soles = [model.geom(s + "_sole").id for s in ("left", "right")]
    # Keep hinge order and axes from player.xml. Convert (forward, left, up)
    # to Three.js (left, up, forward) by the same rotation for every joint.
    segments = []
    for i in range(2, model.nbody):  # skip world and free root
        body = model.body(i)
        start = body.jntadr[0]
        axes = model.jnt_axis[start:start + body.jntnum[0], [1, 2, 0]]
        segment = dict(name=BONES[body.name], axes=axes.tolist())
        if body.name.endswith(("_upper_arm", "_forearm", "_thigh", "_shin")):
            child, = np.flatnonzero(model.body_parentid == i)
            segment.update(child=BONES[model.body(child).name], offset=model.body_pos[child, [1, 2, 0]].tolist())
        segments.append(segment)

    hz = 120
    clips, samples = {}, []
    for name in CLIPS:
        with np.load(OUT / f"{name}.npz") as clip:
            q, time = clip["qpos"], clip["times"]
        if q.shape != (len(time), model.nq) or not np.allclose(time, np.arange(len(time)) / hz, rtol=0, atol=5e-6):
            raise ValueError(f"Expected {hz} Hz research poses in {name}")
        clips[name] = len(q)
        # Match minimum clearance, including airborne intervals. Storing the
        # source hip height instead would make the shorter game legs float.
        block = q.copy()
        block[:, :7] = q[:, [1, 2, 0, 5, 6, 4, 3]]  # xyz, quaternion xyzw
        for row, pose in zip(block, q):
            data.qpos[:] = pose
            mj.mj_forward(model, data)
            extent = np.sum(abs(data.geom_xmat[soles, 6:]) * model.geom_size[soles], axis=1)
            row[1] = min(data.geom_xpos[soles, 2] - extent)
        samples.append(block)

    scale = 10000
    values = np.rint(np.vstack(samples) * scale)
    if not np.isfinite(values).all() or abs(values).max() > 32767:
        raise ValueError("Mocap poses outside int16 range")
    header = json.dumps(dict(clips=clips, segments=segments, scale=scale, hz=hz), separators=(",", ":")).encode()
    output = Path("public/motion/recordings.bin")
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_bytes(struct.pack("<I", len(header)) + header + values.astype("<i2").tobytes())
    print(output, len(values), "frames,", output.stat().st_size, "bytes")


if __name__ == "__main__":
    pack()
