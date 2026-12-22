"""Offline, calibrated reference input. No simulation state is written here."""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "research/body"))
import retarget
import body

OUT = ROOT / "artifacts/experiment-c"
WINDOWS = {"83_55": (2.60, 3.70), "83_66": (3., 3.75)}
DURATION = .45


def cmu(model, clip):
    source = json.loads((ROOT / f"artifacts/mocap/{clip}.json").read_text())
    times, markers, _ = retarget._markers(model, source)
    start, end = WINDOWS[clip]
    frames = []
    for i in np.flatnonzero((times >= start - 1e-5) & (times <= end)):
        joints = {name: p[i, [1, 2, 0]].tolist() for name, p in markers.items()}
        frames.append(dict(t=float(times[i]), root=joints.pop("pelvis"), joints=joints,
                           contacts=None, ball=None, confidence=None, sigma_m=None))
    return dict(source=clip, kind="inferred", axes="left,up,forward", units="m,s",
                calibration="initial hip midpoint over ground, initial facing",
                leg_m=leg(model), lead="right", frames=frames)


def leg(model):
    return sum(np.linalg.norm(model.body("left_" + name).pos) for name in ("shin", "foot"))


def trajectory(model, ref, elapsed):
    """Translate a cropped lead ankle onto the initial stance and normalize reach."""
    if (ref["axes"] != "left,up,forward" or ref["units"] != "m,s" or
            ref["kind"] not in ("observed", "inferred", "simulated") or
            not ref["calibration"] or ref["lead"] not in ("left", "right") or
            not 0 < ref["leg_m"] < 2):
        raise ValueError("Expected calibrated SI motion")
    t, points = [], []
    for f in ref["frames"]:
        p = f["joints"].get(ref["lead"] + "_foot")
        if p is None or (f.get("confidence") is not None and f["confidence"] < .5):
            continue
        t.append(f["t"])
        points.append(p)
    times, xyz = np.asarray(t), np.asarray(points, float)
    if (len(t) < 3 or xyz.shape != (len(t), 3) or not np.isfinite(xyz).all()
            or not np.isfinite(times).all() or np.any(np.diff(times) <= 0)
            or np.max(np.diff(times)) > .2):
        raise ValueError("Missing or invalid ankle track")
    delta = (xyz - xyz[0]) * leg(model) / ref["leg_m"]
    direction = 1 if ref["lead"] == "left" else -1
    span = direction * delta[-1, 0]
    if span < .08:
        raise ValueError("Need an outward lateral step")
    delta[:, 0] *= direction * .36 / span
    return np.column_stack([np.interp(elapsed, (times-times[0])*DURATION/np.ptp(times), col)
                            for col in delta.T])
