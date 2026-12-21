"""Run after run.py. Check the physical recording and the reference boundary."""
import json
import sys

import mujoco as mj
import numpy as np

from run import OUT, body, trajectory, trial

model = body.make_model()


def check_recording(frames):
    data = mj.MjData(model)
    assert len(frames) == 270
    torques = np.array([f["torque"] for f in frames])
    lo, hi = model.actuator_ctrlrange.T
    assert np.all((lo <= torques) & (torques <= hi))
    for f in frames[::25]:
        data.qpos[:] = f["simulated"]["qpos"]
        mj.mj_forward(model, data)
        np.testing.assert_allclose(data.xpos[1:, [1, 2, 0]], f["simulated"]["positions"],
                                   atol=1e-6)


if "--horizons" in sys.argv:
    from horizons import DEST
    rows = json.loads((DEST/"metrics.json").read_text())["rows"]
    assert len(rows) == 208
    for row in rows:
        name = row["id"].replace("/", "_") + f'_{row["horizon_ms"]}.json'
        check_recording(json.loads((DEST/name).read_text()))
        assert len(row["plan_ms"]) == 25 and row["max_delta_Nm"] > 0
    print("Horizon recording, torque limits and planner checks passed")
    sys.exit(0)

mpc = "--mpc" in sys.argv
if mpc:
    from mpc import SCALES
    OUT = OUT / "mpc"
ref = json.loads((OUT/"83_66.json").read_text())
motion = json.loads((OUT/"motion.json").read_text())
rows = json.loads((OUT/"metrics.json").read_text())["rows"]
assert len(rows) == len(motion["trials"]) == (197 if mpc else 77)
assert rows[0]["state"] == "stable"
for mode in (["blend", *SCALES] if mpc else ["blend"]):
    clean, pushed = [motion["trials"][f"83_66/-1/{i}/{mode}"] for i in (0, 1)]
    assert clean[:25] == pushed[:25]  # through 480 ms, impulse at 492 ms
    assert clean[25]["simulated"] != pushed[25]["simulated"]
    assert [f["requested"]["ankle"] for f in clean] == [f["requested"]["ankle"] for f in pushed]
    assert trial(ref, mode, -1, 10, .092, record=True)[1] == pushed

if mpc:
    for row in rows:
        if row["mode"] in SCALES:
            assert len(row["plan_ms"]) == 25 and row["max_delta_Nm"] > 0
    for clip in ("83_55", "83_66"):
        for side in (-1, 1):
            for case in range(1, 9):
                group = [motion["trials"][f"{clip}/{side}/{case}/{mode}"]
                         for mode in ("hand", "blend", *SCALES)]
                for sample in zip(*group):
                    assert len({tuple(f["requested"]["ankle"]) for f in sample}) == 1

for frames in motion["trials"].values():
    check_recording(frames)

ref["frames"] = ref["frames"][:5] + ref["frames"][-5:]
with np.testing.assert_raises(ValueError):
    trajectory(model, ref, np.array([0.]))
print("Recording, repeat, impulse, limits and gap checks passed")
