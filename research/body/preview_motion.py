"""Build an offline landmark overlay from four local retargeted clips."""

import json
from pathlib import Path

import mujoco as mj
import numpy as np

from body import make_model

OUT = Path(__file__).resolve().parents[2] / "artifacts/mocap"
CLIPS = {"83_66": "Short sidestep", "83_55": "Medium sidestep", "10_01": "Kick", "11_01": "Kick"}


def preview(model, key):
    with np.load(OUT / f"{key}.npz", allow_pickle=False) as clip:
        names = clip["names"].astype(str).tolist()
        target, poses, times = clip["targets"], clip["qpos"], clip["times"]
    ids = [model.body(name).id for name in names]
    edges = []
    for i, body_id in enumerate(ids):
        parent = model.body_parentid[body_id]
        if parent:  # The head origin is at the base of the neck, between the shoulders.
            j = names.index("head") if names[i].endswith("_upper_arm") else ids.index(parent)
            edges.append([i, j])
    data = mj.MjData(model)
    fitted = []
    for pose in poses:
        data.qpos[:] = pose
        mj.mj_kinematics(model, data)
        fitted.append(data.xpos[ids])
    points = np.stack([target, fitted], axis=1)
    if len(points) != len(times) or not np.isfinite(points).all():
        raise ValueError(f"Invalid landmarks in {key}")
    # Keep the camera fixed for the entire clip to make drift visible.
    low, high = (fn(points, axis=(0, 1, 2)) for fn in (np.min, np.max))
    low[2] = min(0, low[2])
    return dict(label=f"{key} · {CLIPS[key]}", edges=edges, seconds=times.tolist(),
                points=points.round(4).tolist(), center=((low + high) / 2).tolist(),
                span=(high - low).tolist())


HTML = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Movement review</title>
<style>
body{max-width:960px;margin:4vh auto;padding:0 18px;background:#10171a;color:#edf5f4;font:15px system-ui}
header,section,nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
h1{font-size:24px;letter-spacing:-.6px;margin-right:auto}
button,select{background:#223135;color:inherit;border:1px solid #385053;padding:8px 12px;border-radius:8px;font:inherit}
button{background:#c8fa64;color:#142123;width:80px;cursor:pointer}
section{margin:16px 0}figure{margin:0;flex:1 1 300px;background:#182428;border-radius:12px}
figcaption{padding:14px 18px 0;font-weight:bold}canvas{display:block;width:100%;aspect-ratio:1.2}
input{flex:1;accent-color:#c8fa64}output{font-variant-numeric:tabular-nums}
p,small{color:#acbfc1}strong{color:#60d6fb}b{color:#c8fa64}
</style>
<header><h1>Movement review</h1><select id="clip" aria-label="Motion clip"></select></header>
<p><strong>● Aligned landmarks</strong> &nbsp; <b>● MuJoCo fit</b> &nbsp; <output id="error"></output></p>
<section>
<figure><figcaption>Front · Y / Z</figcaption><canvas></canvas></figure>
<figure><figcaption>Side · X / Z</figcaption><canvas></canvas></figure>
</section>
<nav>
<button>Play</button><input type="range" min="0" value="0" aria-label="Frame">
<output id="clock"></output><select id="speed" aria-label="Playback speed"><option value=".25">¼×</option>
<option value=".5">½×</option><option selected value="1">1×</option></select>
</nav>
<p>Body origins only. Unloaded pose playback cannot verify balance or contact forces.</p>
<small>The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.</small>
<script>
const clips = __DATA__;
const select = document.querySelector('#clip'), slider = document.querySelector('input');
const button = document.querySelector('button'), speed = document.querySelector('#speed');
const views = document.querySelectorAll('canvas');
clips.forEach((c,i) => select.add(new Option(c.label, i)));
let clip, raf, last, time;
function draw() {
  const i = +slider.value, [a,b] = clip.points[i], {span,center} = clip;
  const mse = a.reduce((sum,p,k) => sum + p.reduce((s,v,j) => s+(v-b[k][j])**2,0),0)/a.length;
  document.querySelector('#error').value = '3D RMS ' + (Math.sqrt(mse)*100).toFixed(1) + ' cm';
  document.querySelector('#clock').value = clip.seconds[i].toFixed(2)+' / '+clip.seconds.at(-1).toFixed(2)+' s';
  views.forEach((canvas,k) => {
    const ctx = canvas.getContext('2d'), w=canvas.width, h=canvas.height, axis=1-k;
    const scale = .88*Math.min(w/Math.max(span[0],span[1]), h/span[2]);
    const x = p => w/2 + (p[axis]-center[axis])*scale, y = p => h/2 - (p[2]-center[2])*scale;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#456065';
    ctx.fillRect(0,y([0,0,0]),w,devicePixelRatio);
    ctx.lineCap='round';
    [a,b].forEach((pts,n) => {
      ctx.strokeStyle = ctx.fillStyle = n?'#c8fa64':'#60d6fb';
      ctx.lineWidth = (n?2:5)*devicePixelRatio;
      ctx.beginPath();
      for(const [u,v] of clip.edges){
        ctx.moveTo(x(pts[u]),y(pts[u]));
        ctx.lineTo(x(pts[v]),y(pts[v]));
      }
      ctx.stroke();
      for(const p of pts){
        ctx.beginPath();
        ctx.arc(x(p),y(p),(n?3:5)*devicePixelRatio,0,Math.PI*2);
        ctx.fill();
      }
    });
  });
}
function pause(){
  cancelAnimationFrame(raf);
  raf = null;
  button.textContent='Play';
}
function advance(now){
  time += (now-last)*speed.value/1000;
  last = now;
  let i = +slider.value;
  while(clip.seconds[i+1]<=time) i++;
  slider.value=i;
  draw();
  if(i===clip.seconds.length-1) pause();
  else raf=requestAnimationFrame(advance);
}
button.onclick=()=>{
  if(raf) return pause();
  if(slider.value===slider.max) slider.value=0;
  button.textContent='Pause';
  time=clip.seconds[slider.value];
  last=performance.now();
  raf=requestAnimationFrame(advance);
};
slider.oninput=()=>{pause();draw()};
select.onchange=()=>{
  pause();
  clip=clips[select.value];
  slider.max=clip.seconds.length-1;
  slider.value=0;
  draw();
};
select.onchange();
new ResizeObserver(()=>{
  for(const canvas of views) {
    canvas.width=Math.round(canvas.clientWidth*devicePixelRatio);
    canvas.height=Math.round(canvas.clientHeight*devicePixelRatio);
  }
  draw();
}).observe(document.querySelector('section'));
</script></html>"""


if __name__ == "__main__":
    model = make_model()
    clips = [preview(model, key) for key in CLIPS]
    path = OUT / "preview.html"
    path.write_text(HTML.replace("__DATA__", json.dumps(clips, separators=(",", ":"), allow_nan=False)), encoding="utf-8")
    print(path)
