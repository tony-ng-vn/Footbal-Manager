"""Frozen shoulder diagnostic. From checkout root, beside push.py."""
import json, hashlib
from pathlib import Path
import numpy as np
import mujoco as mj
import push as q
import pilot as p

root = Path(__file__).resolve().parent
assert q.sha(root/"push.py")=="cbdac21270b23e613c152f4f19bf1251547b1fb59140ba65bfa6d219ef76e42e"
assert q.sha(root/"results.json")=="678b8e2e4071c535972adaf49dfddd4394cc318ec8146c67cc7d45aedf40f11b"
archive = json.loads((root/"results.json").read_text())["pairs"]
at = 1720
warnings = []

def category(r):
    if "D" in r[-1]:
        return "D"
    if r[7]<.65:
        return "X" if r[7]<0 else "F"
    return "T" if r[-1] else "P"

def burst(mask):
    ticks = np.flatnonzero(mask)
    if not len(ticks):
        return [None,0,0]
    i = int(ticks[0])
    return [i,int(np.cumprod(mask[i:]).sum()),len(ticks)]

def torque(R,U):
    clip = R!=U
    assert not clip[:at].any()
    clip,R,U = clip[at:],R[at:],U[at:]
    early,late = [],[]
    for i in range(27):
        j,b,n = burst(clip[:,i])
        if n:
            if j<25:
                k = int(abs(R[:25,i]).argmax())
                early.append([i,j,b,n,R[j,i],U[j,i],R[k,i]])
            else:
                late.append([i,j,b,n])
    return [*burst(clip.any(1)),int(clip[:25].any(1).sum()),early,late,
            abs(R[25:]).max() if len(R)>25 else None]

def steps(L,F,s):
    events = []
    for i in (0,1):
        z = L[:,7+i]
        e = np.diff(((z>0)&(F[:,i]==0)).astype(int))
        for a in np.flatnonzero(e==1):
            if a<at*s:
                continue
            ends = np.flatnonzero(e[a+1:]==-1)
            if not len(ends):
                continue
            b = int(a+2+ends[0])
            if b>(q.stop+60)*s or b-a-1<20*s or max(z[a+1:b])<.01:
                continue
            load = max((min(F[k:k+30*s,i]) for k in range(b,min(b+50*s+1,len(L)-30*s+1))),default=0)
            good = L[b,5+i]-L[a,5+i]>=.03 and L[b,5+i]-L[b,6-i]>=.03 and load>=100
            events.append((b,i,good,load))
    best = run = 0
    prev = -1
    loads = []
    for b,i,good,f in sorted(events):
        run = (run+1 if i!=prev else 1) if good else 0
        if good:
            loads.append(f)
        best = max(best,run)
        prev = i
    return best,min(loads,default=0)

def trial(s,lead,adj,u,shots,refs):
    warnings.clear()
    m = p.body.make_model()
    h = m.opt.timestep = p.dt/s
    d = p.body.reset(m)
    ids = [m.geom(side+"_sole").id for side in p.sides]
    chest = d.body("chest").xmat
    gait = q.placement(m,d,lead,ids) if adj else p.walker(m,d,.45,lead)
    N = len(p.time)
    L = np.zeros((N*s,13))
    R = np.zeros((N,27))
    U = np.zeros_like(R)
    spec = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,spec))
    prefix = hashlib.sha256()
    effort = delta = other = peak = 0.
    for k,r in enumerate(L):
        j,sub = divmod(k,s)
        if k<=at*s:
            mj.mj_getState(m,d,state,spec)
            prefix.update(state)
        if not sub and at<=j<at+shots:
            mj.mj_forward(m,d)
            mj.mj_subtreeVel(m,d)
            v = float(d.subtree_linvel[1,1])
            p.body.push(m,d,u/shots)
            mj.mj_subtreeVel(m,d)
            change = m.body_subtreemass[1]*(d.subtree_linvel[1,1]-v)
            assert abs(change-u/shots)<1e-8
            delta += change
        mj.mj_step1(m,d)
        r[:3] = d.qpos[:3]
        r[3] = np.linalg.norm(d.qvel[:3])
        r[4] = np.degrees(np.arccos(np.clip(chest[8],-1,1)))
        r[5:7] = d.geom_xpos[ids,0]
        r[7:9] = d.geom_xpos[ids,2]-abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]]
        if not sub:
            hit = next(gait)
            # Read the suspended original generator after its clip, never write.
            g = gait.gi_frame.f_locals["gait"] if adj else gait
            R[j] = g.gi_frame.f_locals["tau"][6:]
            assert np.array_equal(hit[0] if adj else hit,np.flatnonzero(R[j]!=d.ctrl))
        mj.mj_step2(m,d)
        if warnings:
            assert "QACC" in str(warnings)
            break
        U[j] = d.actuator_force
        assert np.array_equal(U[j],d.ctrl)
        effort += U[j]@U[j]
        if adj and not sub:
            peak = hit[1]
        for c in d.contact:
            a = c.efc_address
            if a<0 or 0 not in c.geom:
                continue
            f = d.efc_force[a]
            g = sum(c.geom)
            if g not in ids:
                other += int(f>0)
                continue
            i = ids.index(g)
            r[9+i] += f
            r[11+i] += f*np.hypot(*d.efc_vel[a+1:a+3])
        if r[2]<.65:
            break
    n = k if warnings else k+1
    ticks = (n+s-1)//s
    L,R,U = L[:n],R[:ticks],U[:ticks]
    assert n>at*s and abs(delta-u)<1e-8 and np.isfinite(L).all()
    assert warnings or abs(d.time-n*h)<1e-7
    key = (s,lead,adj)
    if not u:
        refs[key] = prefix.digest(),U,L
    digest,base,trace = refs[key]
    assert prefix.digest()==digest and np.array_equal(U[:at],base[:at])
    du = np.flatnonzero(abs(U-base[:ticks]).max(1)>1e-8)
    dv = np.flatnonzero(abs(L[:,3]-trace[:n,3])>.01)
    response = [int(du[0])-at if len(du) else None,int(dv[0])-at*s if len(dv) else None]
    F = L[:,9:11]
    slip = h*(L[:,11:13]/np.maximum(F,1e-12)).sum(0)
    air = int(sum(F.sum(1)<1))
    tail = L[-250*s:]
    bal = [min(tail[:,2]),max(tail[:,3]),max(tail[:,4]),F[-250*s:].min()]
    full = n==N*s and min(L[:,2])>=.65
    stable = full and bal[0]>=.85 and bal[1]<=.05 and bal[2]<=8 and bal[3]>=100
    best,load = steps(L,F,s)
    dx = L[min(n-1,q.stop*s),0]-L[at*s,0]
    vx = dx/((q.stop-at)*p.dt) if n>q.stop*s else None
    fail = "".join(c for c,b in zip("DFBWPASO",(
        warnings,min(L[:,2])<.65,not stable,best<3,vx is None or vx<.30 or dx<.6,
        air>10*s,max(slip)>=.05,other)) if b)
    clip = torque(R,U)
    rms = np.sqrt(effort/(27*n))
    checked = 0
    if s==1 and shots<=1:
        original = next(a[4+adj] for a in archive if a[:3]==[at if u else q.dev[0],lead,u])
        row = [delta,n-1,best,load,dx,vx,L[-1,1]-L[at,1],min(L[:,2]),max(L[:,4]),
               air,*slip,clip[2],clip[0],rms,abs(U).max(),peak,
               original[17],F.max(),other,bal if full else None,fail]
        fields = [i for i in range(22) if i!=17 and (u or i not in range(2,7))]
        for i in fields:
            assert q.compact(row[i])==original[i],(i,row[i],original[i])
        checked = len(fields)
    return [s,lead,adj,u,shots,delta,checked,*response,n-1,best,load,dx,vx,
            min(L[:,2]),max(L[:,4]),air,*slip,rms,abs(U).max(),F.max(),other,
            bal if full else None,fail,clip,warnings[0].strip() if warnings else None]

def compact(x):
    if isinstance(x,list):
        return [compact(a) for a in x]
    return round(float(x),5) if isinstance(x,(float,np.floating)) else x

def main():
    m = p.body.make_model()
    schema = dict(motors=[m.joint(i+1).name for i in range(27)],
        archive="pairs in push results order, original then adjusted. P pass T threshold only F pelvis below .65 X below ground D QACC",
        row="substeps lead adjusted Ns shots measuredNs checkedFields ctrlDelay speedDelay end steps minLandingN dx vx minZ peakTilt air slipL slipR rmsNm peakNm peakFootN other tail fail clip warning",
        time="SI degrees. ctrl tick 2ms, speedDelay air end physics ticks. End last valid index. Delays vs matched zero from 3.44s, torque >1e-8 Nm, pelvis speed difference >.01",
        match="prefix integration bytes hashed through pre-shot. Shots at right shoulder before control every 2ms. Zero scored from 3.44. push gates scaled to physics ticks",
        clip="2ms ticks from push: onset firstBurst total first50msCount early late peakAbsRequestAfter50ms",
        motor="id onset firstBurst total. First 50ms starters append first requested, delivered and signed largest absolute early request in Nm",
        tail="last .5s minZ maxSpeed maxTilt minFootN. Fail codes as push")
    tags = ["".join(category(x) for x in a[4:]) for a in archive]
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"archive":'+json.dumps(tags,separators=(",",":"))+',"rows":[')
    refs = {}
    sep = ""
    for s in (1,2,4):
        cases = [(0,0,[0,5,-5,-15]),(0,1,[0,5,-15])]
        if s==1:
            cases = [(i,0,[0,5,-5,15,-15]) for i in (0,1)]+cases[1:]
        for lead,adj,values in cases:
            for u in values:
                for shots in ([0] if not u else [1,25] if u==-15 or (s==1 and not adj) else [1]):
                    r = trial(s,lead,adj,u,shots,refs)
                    print(sep+json.dumps(compact(r),separators=(",",":"),allow_nan=False))
                    sep = ","
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(warnings.append)
    try:
        main()
    finally:
        mj.set_mju_user_warning(None)
