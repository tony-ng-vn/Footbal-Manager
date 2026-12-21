"""Optional synchronous MJPC adapter. One Python trial at a time."""
import ctypes as ct
import sys
from pathlib import Path
from time import perf_counter

import mujoco as mj
import numpy as np

from reference import OUT
import body
from recovery import Recovery

SCALES = {"mpc10": .010, "mpc25": .025, "mpc50": .050}


class Planner:
    def __init__(self, model, policy, foot, goal, mode):
        # Add only planner metadata to the prediction model.
        xml = Path(body.__file__).with_name("player.xml").read_text()
        extra = """
        <custom>
          <numeric name="sampling_trajectories" data="12"/>
          <numeric name="sampling_spline_points" data="3"/>
        </custom>
        <sensor><user name="step" dim="9" needstage="acc" user="0 1 0 1"/></sensor>
        """
        m = self.model = mj.MjModel.from_xml_string(xml.replace("</mujoco>", extra+"</mujoco>"))
        m.geom_priority[:] = model.geom_priority
        m.geom_friction[:] = model.geom_friction
        assert (m.nu, m.nuser_actuator, m.opt.timestep) == (27, 2, .002)
        self.goals = np.ascontiguousarray(goal[:, [2, 0, 1]])
        self.targets = np.empty((320, m.nu))
        template = Recovery(model)
        template.lead, template.trail = policy.lead, policy.trail
        template.sign = policy.sign
        d = body.reset(model)
        for k in range(len(self.targets)):
            template.start = -k*m.opt.timestep
            template.control(model, d)
            self.targets[k] = template.target
        filename = "libstep.dylib" if sys.platform == "darwin" else "libstep.so"
        lib = self.lib = ct.CDLL(str(OUT/"build"/filename))
        ptr = ct.c_void_p
        lib.begin_step.argtypes = [ptr, ct.c_int, ct.c_int, ct.c_int, ptr, ptr, ct.c_double]
        lib.begin_step.restype = lib.end_step.restype = None
        lib.adjust.argtypes = [ptr, ct.c_int, ptr]
        lib.begin_step(m._address, policy.lead, policy.trail, foot,
                       self.goals.ctypes.data, self.targets.ctypes.data, SCALES[mode])
        self.delta = np.empty(m.nu)
        self.latency = []
        self.max_delta = 0.

    def apply(self, d, k):
        if k >= 250:
            return
        start = perf_counter()
        if self.lib.adjust(d._address, k, self.delta.ctypes.data) != 1:
            raise RuntimeError("MJPC requires exclusive MuJoCo callbacks")
        if k % 10 == 0:
            self.latency.append(1000*(perf_counter()-start))
        self.max_delta = max(self.max_delta, np.abs(self.delta).max())
        np.clip(d.ctrl+self.delta, *self.model.actuator_ctrlrange.T, out=d.ctrl)

    def close(self):
        self.lib.end_step()
