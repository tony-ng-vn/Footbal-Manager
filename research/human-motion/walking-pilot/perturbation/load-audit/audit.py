"""From checkout root, stdout JSON. Zero-based ticks, 2 ms."""
from pathlib import Path
import sys,json
import numpy as np
import mujoco as mj
root = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(root),str(root/"stability")]
import study as s
import diagnostic as g
import push as q
import pilot as p
assert q.sha(root/"stability/study.py")=="bd0c8aa497a6bac7eca7d6bf7546c2ab2e6deb668896e219a97c6f3247a9db7f"
assert q.sha(root/"stability/results.json")=="2149c864bbc67b6b6c514dd46333e8a845679fe264b04c2cb2ae85f0195af75c"
archive = {(a,b,c):r for a,b,c,_,_,r in g.archive}
warnings = []
quiet = {}
traces = []

def action(m,d,gait,prev,on):
    next(gait)
    f = gait.gi_frame.f_locals["gait"].gi_frame.f_locals
    w,J,R = f["w"],f["J"],f["wrench"]
    split = np.array([w,1-w])
    terms = (J[21:,6:].reshape(2,6,27).transpose(0,2,1)@R)*split[:,None]
    raw = f["tau"][6:].copy()
    before = d.ctrl.copy()
    if prev is not None and on:
        for i in range(2):
            if prev[i]<1:
                raw += terms[i]
        d.ctrl[:] = np.clip(raw,*m.actuator_ctrlrange.T)
    return split*R[2],terms,raw,before

def run(case,on,pair):
    at,lead,u = case
    m = p.body.make_model()
    assert m.opt.timestep==p.dt==.002 and not mj.mj_isSparse(m)
    d = p.body.reset(m)
    ids = [m.geom(b+"_sole").id for b in p.sides]
    gait = q.placement(m,d,lead,ids)
    chest = d.body("chest").xmat
    spec = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,spec))
    L = np.zeros((len(p.time),13))
    warnings.clear()
    pre = quiet.setdefault((lead,on),[])
    diff = first = jump = clip = invalid = None
    count = jumps = clips = other = 0
    bad = ""
    # Diagnostic windows only. Never passed to action.
    start,end,i = (1615,1643,0) if lead else (1720,1740,1)
    watch = not u or case in archive
    ix = np.array([20,19])+6*i
    dof = ix+6
    log = {}
    changed = None
    for j,t in enumerate(p.time):
        mj.mj_getState(m,d,state,spec)
        if not u or j<=at:
            b = state.tobytes()
            if not u:
                pre.append(b)
            else:
                assert b==pre[j]
            if not on:
                pair.append(b)
            elif diff is None and (j>=len(pair) or pair[j]!=b):
                diff = j
        if j==at and u:
            mj.mj_forward(m,d)
            mj.mj_subtreeVel(m,d)
            v = float(d.subtree_linvel[1,1])
            p.body.push(m,d,u)
            mj.mj_subtreeVel(m,d)
            assert abs(m.body_subtreemass[1]*(d.subtree_linvel[1,1]-v)-u)<1e-8
        mj.mj_step1(m,d)
        mj.mj_getState(m,d,state,spec)
        r = L[j]
        r[:3] = d.qpos[:3]
        if j and np.linalg.norm(r[:3]-L[j-1,:3])>.1:
            jumps += 1
            if jump is None:
                jump = j
        if not np.isfinite(state).all() or abs(d.time-t)>1e-7:
            bad = "N" if not np.isfinite(state).all() else "C"
            break
        r[3] = np.linalg.norm(d.qvel[:3])
        r[4] = np.degrees(np.arccos(np.clip(chest[8],-1,1)))
        r[5:7] = d.geom_xpos[ids,0]
        r[7:9] = d.geom_xpos[ids,2]-abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]]
        prev = L[j-1,9:11] if j else None
        plan,terms,raw,before = action(m,d,gait,prev,on)
        record = watch and start<=j<=end+1
        if record:
            vel = d.qvel[dof]
            if changed is None and np.any(before[ix]!=d.ctrl[ix]):
                changed = j
        mj.mj_step2(m,d)
        if warnings or abs(d.time-t-p.dt)>1e-7 or r[2]<0:
            bad = "Q" if warnings else "C" if abs(d.time-t-p.dt)>1e-7 else "Z"
            break
        if np.any(before!=d.ctrl):
            count += 1
            if first is None:
                first = j
        if np.any(raw!=d.ctrl):
            clips += 1
            if clip is None:
                clip = j
        if record:
            reaction = np.zeros(2)
        for c in d.contact:
            a = c.efc_address
            if a<0 or 0 not in c.geom:
                continue
            geom = sum(c.geom)
            f = d.efc_force[a]
            if geom not in ids:
                other += int(f>0)
                continue
            h = ids.index(geom)
            r[9+h] += f
            r[11+h] += f*np.hypot(*d.efc_vel[a+1:a+3])
            if record and h==i:
                assert c.dim==3
                z = slice(a,a+3)
                reaction += d.efc_force[z]@d.efc_J.reshape(-1,m.nv)[z][:,dof]
        if record:
            assert np.array_equal(d.ctrl,d.actuator_force)
            log[j] = [j,*plan,*prev,*r[9:11],*terms[i,ix],*reaction,
                      *raw[ix],*d.ctrl[ix],*vel,*d.qacc[dof]]
        if r[2]<.65:
            break
    if bad:
        invalid = [j,r[2] if np.isfinite(r[2]) else None]
        j -= 1
    L = L[:j+1]
    F = L[:,9:11]
    air = int(sum(F.sum(1)<1))
    slip = p.dt*(L[:,11:13]/np.maximum(F,1e-12)).sum(0)
    low = min(L[:,2])
    tail = [min(L[-250:,2]),max(L[-250:,3]),max(L[-250:,4]),F[-250:].min()]
    full = j+1==len(p.time) and low>=.65
    stable = full and tail[0]>=.85 and tail[1]<=.05 and tail[2]<=8 and tail[3]>=100
    g.at = at
    best,load = g.steps(L,F,1)
    dx = L[min(j,q.stop),0]-L[min(j,at),0]
    vx = dx/((q.stop-at)*p.dt) if j>=q.stop else None
    gate = "".join(c for c,b in zip("DFBWPASO",(
        bad,low<.65,not stable,best<3,vx is None or vx<.30 or dx<.6,
        air>10,max(slip)>=.05,other)) if b)
    status = bad or ("F" if low<.65 else "T" if gate else "P")
    if not on and case in archive:
        old = archive[case]
        if bad=="Z":
            assert [j+1,q.compact(r[2])]==[old[1],old[7]]
        else:
            assert q.compact([j,best,load,dx,vx,L[-1,1]-L[at,1],low,
                              max(L[:,4]),air,*slip,clips])==old[1:13]
            assert gate==old[-1]
    if log:
        def find(test):
            return next((k for k,x in log.items() if test(x)),None)
        absent = find(lambda x:x[1+i]>=1 and x[5+i]<1)
        eligible = find(lambda x:x[1+i]>=1 and x[3+i]<1)
        mismatch = find(lambda x:max(abs(x[7]-x[9]),abs(x[8]-x[10]))>10)
        peak = [max(abs(x[h]) for k,x in log.items() if k<=end) for h in (15,17)]
        picks = {start,end}
        if case in s.cases:
            picks.update([start+1,changed,mismatch,absent,eligible,end-1,end+1])
        traces.append([lead,u,on,absent,eligible,mismatch,*peak,changed,
                       [[round(float(v),3) for v in x] for k,x in log.items() if k in picks]])
    return [status,j,low,invalid,jump,jumps,diff,first,count,clip,clips,best,load,
            dx,vx,*slip,air,tail if full else None,gate]

def main():
    rows = []
    def compare(case):
        pair = []
        rows.append([*case,run(case,0,pair),run(case,1,pair)])
    for lead in (0,1):
        compare((1230,lead,0))
    for at,lead,u in s.cases:
        for shot in (u,5,-15 if lead else -5):
            compare((at,lead,shot))
    def supported():
        for a,b,u,x,y in rows:
            if (x[0]=="P" and y[0]!="P") or y[0] not in "PFT" or y[5]:
                return False
            if not u and (y[10]>x[10] or y[11]<x[11]):
                return False
        for at,b,u in s.cases:
            x,y = [t for t in traces if t[:2]==[b,u]]
            h = 6 if b else 7
            if y[8] is None or y[8]>=(1643 if b else 1740) or y[h]>=x[h]:
                return False
        return True
    if supported():
        for at in (1627,1732):
            for lead in (0,1):
                for u in (5,-5,15,-15):
                    compare((at,lead,u))
    schema = dict(pair="pushTick lead0Left Ns adjusted gated. 2ms SI tilt deg. zero scored from 1230",
        row="status end minZ invalidTickZ jumpFirst jumps firstStateDiff firstCtrlChange changedTicks firstClip clips steps loadN dx vx slipL slipR airTicks tail gate",
        status="P pass F fall T other Z negative Q warning N nonfinite C clock. invalid omitted. jump>.1m",
        checks="own quiet bytes through prepush. diff vs adjusted through prepush or full quiet. ctrl change vs ungated on same state",
        gate="DFBWPASO invalid fall balance walk progress air slip other. tail minZ speedMax tiltMax minFootN",
        trace="lead Ns gated firstAbsent firstEligible firstMismatch peakPitchV peakPitchA firstAnkleChange samples. lead1 L 1615-1643 lead0 R 1720-1740",
        markers="plan>=1 current or previous Fn<1. mismatch either ankle axis >10Nm. firsts include extra tick",
        sample="tick planLR prevLR solvedLR virtualPR contactPR requestPR motorPR velocityPR accelPR. PR pitch roll. virtual subtracted unless gated. velocity pre, solve current")
    print('{"schema":'+json.dumps(schema,separators=(",",":")))
    for name,data in (("pairs",rows),("traces",traces)):
        print(',"'+name+'":[')
        for i,x in enumerate(data):
            print(("," if i else "")+json.dumps(s.tidy(x),separators=(",",":"),allow_nan=False))
        print("]")
    print("}")

if __name__=="__main__":
    mj.set_mju_user_warning(warnings.append)
    try:
        main()
    finally:
        mj.set_mju_user_warning(None)
