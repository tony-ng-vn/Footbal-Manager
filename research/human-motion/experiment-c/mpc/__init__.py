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
    def __init__(self, model, policy, foot, goal, mode, horizon_ms, balance_weight, window_ms):
        # Add only planner metadata to the prediction model.
        xml = Path(body.__file__).with_name("player.xml").read_text()
        extra = f"""
        <custom>
          <numeric name="sampling_trajectories" data="12"/>
          <numeric name="sampling_spline_points" data="3"/>
        </custom>
        <sensor><user name="step" dim="{10 if balance_weight > 0 else 9}" needstage="acc" user="0 1 0 1"/></sensor>
        """
        m = self.model = mj.MjModel.from_xml_string(xml.replace("</mujoco>", extra+"</mujoco>"))
        m.geom_priority[:] = model.geom_priority
        m.geom_friction[:] = model.geom_friction
        assert (m.nu, m.nuser_actuator, m.opt.timestep) == (27, 2, .002)
        if not isinstance(window_ms, int) or window_ms % 20 or not 20 <= window_ms <= 2*len(goal):
            raise ValueError("Window must span whole 20 ms plans within the trial")
        self.active = window_ms // 2
        if not isinstance(horizon_ms, int) or horizon_ms % 2 or not 2 <= horizon_ms <= 1022:
            raise ValueError("Expected 1 to 511 physical steps of 2 ms")
        samples = 1 + horizon_ms // 2  # MJPC includes the initial state
        # Forecast beyond the last observation by holding the final ankle request.
        length = self.active + samples
        self.goals = np.ascontiguousarray(goal[:length, [2, 0, 1]])
        if len(self.goals) < length:
            self.goals = np.pad(self.goals, ((0, length-len(self.goals)), (0, 0)), mode="edge")
        self.targets = np.empty((length, m.nu))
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
        lib.begin_window.argtypes = [ptr, ct.c_int, ct.c_int, ct.c_int, ptr, ptr, ct.c_double,
                                     ct.c_int, ct.c_int, ct.c_double, ct.c_int]
        lib.end_step.restype = None
        lib.adjust.argtypes = [ptr, ct.c_int, ptr]
        if lib.begin_window(m._address, policy.lead, policy.trail, foot,
                            self.goals.ctypes.data, self.targets.ctypes.data, SCALES[mode],
                            samples, min(len(self.targets), len(self.goals)), balance_weight, self.active) != 0:
            raise ValueError("Invalid balance weight, sensor dimensions or forecast length")
        self.delta = np.empty(m.nu)
        self.latency = []
        self.max_delta = 0.

    def apply(self, d, k):
        if k >= self.active:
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
