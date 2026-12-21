"""Run after run.py. Check the physical recording and the reference boundary."""
import json

import mujoco as mj
import numpy as np

from run import OUT, body, trajectory, trial

model = body.make_model()
ref = json.loads((OUT/"83_66.json").read_text())
motion = json.loads((OUT/"motion.json").read_text())
rows = json.loads((OUT/"metrics.json").read_text())["rows"]
assert len(rows) == len(motion["trials"]) == 77
assert rows[0]["state"] == "stable"
clean, pushed = [motion["trials"][f"83_66/-1/{i}/blend"] for i in (0, 1)]
assert clean[:25] == pushed[:25]  # through 480 ms, impulse at 492 ms
assert clean[25]["simulated"] != pushed[25]["simulated"]
assert [f["requested"]["ankle"] for f in clean] == [f["requested"]["ankle"] for f in pushed]
assert trial(ref, "blend", -1, 10, .092, record=True)[1] == pushed

data = mj.MjData(model)
for frames in motion["trials"].values():
    assert len(frames) == 270
    torques = np.array([f["torque"] for f in frames])
    lo, hi = model.actuator_ctrlrange.T
    assert np.all((lo <= torques) & (torques <= hi))
    for f in frames[::25]:
        data.qpos[:] = f["simulated"]["qpos"]
        mj.mj_forward(model, data)
        np.testing.assert_allclose(data.xpos[1:, [1, 2, 0]], f["simulated"]["positions"],
                                   atol=1e-6)

ref["frames"] = ref["frames"][:5] + ref["frames"][-5:]
with np.testing.assert_raises(ValueError):
    trajectory(model, ref, np.array([0.]))
print("Recording, repeat, impulse, limits and gap checks passed")
