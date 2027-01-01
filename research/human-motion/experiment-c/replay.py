"""Offline rendering only. The simulation never reads these playback states."""
import argparse
import json
import subprocess

import mujoco as mj
import numpy as np

from reference import OUT, body

parser = argparse.ArgumentParser()
group = parser.add_mutually_exclusive_group()
group.add_argument("--compare", choices=["mpc10", "mpc25", "mpc50"])
group.add_argument("--horizons", action="store_true")
group.add_argument("--balance", action="store_true")
group.add_argument("--windows", action="store_true")
group.add_argument("--search", action="store_true")
args = parser.parse_args()
study = next((s for s in ("horizons", "balance", "windows", "search") if getattr(args, s)), None)
if study:
    from horizons import HORIZONS, FRESH, BALANCE_FRESH, WEIGHTS, WINDOW_MS, WINDOW_FRESH, SEARCH_FRESH
    from run import HELD
    OUT = OUT/study
    cases = HELD.copy()
    for name, extra in (("horizons", FRESH), ("balance", BALANCE_FRESH),
                        ("windows", WINDOW_FRESH), ("search", SEARCH_FRESH)):
        cases.extend(extra)
        if name == study:
            break
    settings, labels = {
        "horizons": (HORIZONS, [f"{ms} ms" for ms in HORIZONS]),
        "balance": (WEIGHTS, ["Baseline", *[f"Weight {w}" for w in WEIGHTS[1:]]]),
        "windows": (WINDOW_MS, [f"{ms/1000:g} s" for ms in WINDOW_MS]),
        "search": ((0, 1), ["Baseline", "Foot search"]),
    }[study]
    indices = [0, 5, len(cases)-len(extra)+1]
    events = [None, cases[4], extra[0]]
    panels = []
    for setting in settings:
        panel = []
        for case in indices:
            path = OUT/f"83_66_-1_{case}_{setting}.json"
            panel.extend(json.loads(path.read_text())[::2])
        panels.append(panel)
else:
    if args.compare:
        OUT = OUT / "mpc"
    record = json.loads((OUT/"motion.json").read_text())
    panels = [record["trials"][f"83_66/-1/{i}/blend"] for i in (0, 1, 5)]
    labels = ["Clean step", "10 N·s along", "23 N·s along"]
    if args.compare:
        from run import HELD
        modes = ["hand", "blend", args.compare]
        panels = [sum((record["trials"][f"83_66/-1/{case}/{mode}"][::2]
                       for case in (0, 1, 5)), []) for mode in modes]
        labels = ["Hand", "CMU blend", f"MJPC  {int(args.compare[3:])/10:g}%"]
        events = [None, HELD[0], HELD[4]]
m = body.make_model()
d = body.reset(m)
cam = mj.MjvCamera()
mj.mjv_defaultCamera(cam)
cam.lookat[:] = [0, -.22, .92]
cam.distance = 2.95
cam.azimuth = 175
cam.elevation = -8
m.geom_rgba[1:] = [.32, .75, .92, 1]
m.geom_rgba[0] = [.08, .19, .20, 1]
m.vis.headlight.ambient[:] = .48
width = 400*len(panels)
sequential = args.compare or study
filters = [f"pad={width}:590:0:78:color=0x101c29"]
for i, label in enumerate(labels):
    filters.append(f"drawtext=expansion=none:text='{label}':x={i*400+26}:y=26:fontsize=24:fontcolor=white")
    if sequential:
        for j, event in enumerate(events):
            label = f"{event[0]} N·s" if event else "Clean"
            filters.append(f"drawtext=expansion=none:text='{label}':x={i*400+266}:y=26:fontsize=22:"
                           f"fontcolor=0xffce69:enable='gte(t,{j*5.4})*lt(t,{j*5.4+5.4})'")
            if event:
                onset = j*5.4 + .4 + event[1]
                filters.append(f"drawtext=text='<<<   PUSH':x={i*400+30}:y=145:fontsize=19:"
                               f"fontcolor=0xffb544:enable='between(t,{onset},{onset+.29})'")
    elif i:
        filters.append(f"drawtext=text='<<<   PUSH':x={i*400+30}:y=145:fontsize=19:"
                       "fontcolor=0xffb544:enable='between(t,0.98,1.3)'")
speed = "1x" if sequential else "0.5x"
filters.append(f"drawtext=text='CMU 83_66    /    {speed} speed     •     Gold marks the requested ankle position':"
               "x=26:y=540:fontsize=19:fontcolor=0xffce69")
cmd = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
       "-s", f"{width}x440", "-r", "25", "-i", "-", "-vf", ",".join(filters),
       "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "22" if study else "17", str(OUT/((args.compare or "replay")+".mp4"))]
with mj.Renderer(m, 440, 400) as renderer, subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
    for frames in zip(*panels):
        images = []
        for frame in frames:
            d.qpos[:] = frame["simulated"]["qpos"]
            mj.mj_forward(m, d)
            renderer.update_scene(d, cam)
            scene = renderer.scene
            pos = np.array(frame["requested"]["ankle"])[[2, 0, 1]]
            mj.mjv_initGeom(scene.geoms[scene.ngeom], mj.mjtGeom.mjGEOM_SPHERE,
                            np.full(3, .046), pos, np.eye(3).ravel(),
                            np.array([1, .61, .04, 1], np.float32))
            scene.ngeom += 1
            images.append(renderer.render())
        proc.stdin.write(np.hstack(images).tobytes())
    proc.stdin.close()
    if proc.wait():
        raise RuntimeError("ffmpeg failed")
