"""Offline rendering only. The simulation never reads these playback states."""
import json
import subprocess

import mujoco as mj
import numpy as np

from reference import OUT, body

record = json.loads((OUT/"motion.json").read_text())
panels = [record["trials"][f"83_66/-1/{i}/blend"] for i in (0, 1, 5)]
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
labels = ["Clean step", "10 N·s along", "23 N·s along"]
filters = ["pad=1200:590:0:78:color=0x101c29"]
for i, label in enumerate(labels):
    filters.append(f"drawtext=text='{label}':x={i*400+26}:y=26:fontsize=24:fontcolor=white")
    if i:
        filters.append(f"drawtext=text='<<<   PUSH':x={i*400+30}:y=145:fontsize=19:"
                       "fontcolor=0xffb544:enable='between(t,0.98,1.3)'")
filters.append("drawtext=text='CMU 83_66    /    0.5x speed     •     Gold marks the requested ankle position':"
               "x=26:y=540:fontsize=21:fontcolor=0xffce69")
cmd = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
       "-s", "1200x440", "-r", "25", "-i", "-", "-vf", ",".join(filters),
       "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "17", str(OUT/"replay.mp4")]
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
