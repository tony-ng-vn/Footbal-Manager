"""Two frozen adjusted replays. Samples are pre-integration, SI units."""
import json
from pathlib import Path
import numpy as np
import mujoco as mj
import push as q
import pilot as p

root = Path(__file__).resolve().parent
assert q.sha(root/"push.py")=="cbdac21270b23e613c152f4f19bf1251547b1fb59140ba65bfa6d219ef76e42e"
assert q.sha(root/"results.json")=="678b8e2e4071c535972adaf49dfddd4394cc318ec8146c67cc7d45aedf40f11b"
pairs = json.loads((root/"results.json").read_text())["pairs"]

def replay(at,lead,u):
    old = next(a[5] for a in pairs if a[:3]==[at,lead,u])
    m = p.body.make_model()
    assert m.opt.timestep==p.dt==.002
    d = p.body.reset(m)
    gait = q.placement(m,d,lead,[m.geom(s+"_sole").id for s in p.sides])
    spec = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,spec))
    warnings = []
    mj.set_mju_user_warning(warnings.append)
    heights = []
    previous = None
    jump = prev = None
    for j,t in enumerate(p.time):
        if j==at:
            mj.mj_forward(m,d)
            mj.mj_subtreeVel(m,d)
            v = float(d.subtree_linvel[1,1])
            p.body.push(m,d,u)
            mj.mj_subtreeVel(m,d)
            assert abs(m.body_subtreemass[1]*(d.subtree_linvel[1,1]-v)-u)<1e-8
        mj.mj_step1(m,d)
        mj.mj_getState(m,d,state,spec)
        xyz = d.qpos[:3].copy()
        z = float(xyz[2])
        sample = [j,round(float(t),3),round(z,9)]
        if prev is not None and jump is None:
            dist = np.linalg.norm(xyz-prev)
            if dist>.1:
                jump = [sample,round(float(dist),9),previous,round(min(heights),9)]
        prev = xyz
        bad = []
        if not np.isfinite(state).all():
            bad.append("nonfinite")
        if abs(d.time-t)>1e-7:
            bad.append("clock")
        if z<0:
            bad.append("negativeZ")
        if "nonfinite" not in bad:
            next(gait)
            mj.mj_step2(m,d)
            if warnings:
                bad.append(warnings[0].strip())
            if abs(d.time-(t+p.dt))>1e-7:
                bad.append("clock")
        if bad:
            break
        previous = sample
        heights.append(z)
    assert bad and heights
    # push.py excludes a solver warning tick but includes negative height.
    end = j-1 if warnings else j
    low = min(heights) if warnings else min(min(heights),z)
    assert [end,round(low,5)]==[old[1],old[7]]
    return dict(case=[at,lead,u],jump=jump,invalid=sample,reasons=bad,
                previous=previous,earlierMin=round(min(heights),9),
                earlierBelow=sum(h<.65 for h in heights),archive=[end,old[7]])

if __name__=="__main__":
    try:
        rows = [replay(1615,1,15),replay(1720,0,-15)]
    finally:
        mj.set_mju_user_warning(None)
    print(json.dumps(dict(case="pushTick lead Ns",sample="tick seconds preStepZ",
        jump="first >0.1m sample, distance, previous sample, prior minZ",
        archive="matched endTick minZ",rows=rows),separators=(",",":"),allow_nan=False))
