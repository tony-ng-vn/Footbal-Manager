"""Run from repo root. Frozen 0.45 m/s gait, original stop at 5.8 s."""
import sys, json, hashlib, types
from pathlib import Path
import numpy as np
import mujoco as mj

base = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import pilot as p

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

assert sha(base/"pilot.py")=="e229bfd35d4e7e0d715094c5f4e73ad608ec734bb5ce792f56f0ba531c4c110b"
assert sha(base/"metrics.json")=="aed6c940f61b3a932562d355c1d26bf38ed57d44889bba52e9a2764b2790b29f"
old = json.loads((base/"metrics.json").read_text())
assert sha(Path("research/body/player.xml"))==old["model"]
dt = p.dt
stop = round(p.stop/dt)
dev = [1230,1390]
fresh = [1615,1720]

def placement(m,d,lead,ids):
    # Same compiled walker with a private plan callback. Only ankle y changes.
    refs = []
    offset = np.zeros(2)
    def plan(*args):
        refs[:] = p.plan(*args)
        refs[0][:,[22,28]] += offset  # Keep stance through stop replan.
        return refs
    gait = types.FunctionType(p.walker.__code__,dict(vars(p),plan=plan))(m,d,.45,lead)
    peak = 0.
    active = None
    used = -1
    for j,t in enumerate(p.time):
        k,u = divmod(j-round(p.start/dt),round(p.T/dt))
        i = (lead+k)%2
        h = 22+6*i
        left = round(p.swing/dt)-u
        # One quintic per free swing. Restore nominal on a later free swing.
        if 0<=k<=p.n and left>0 and used!=k and left>=50:
            g = ids[i]
            if d.geom_xpos[g,2]-abs(d.geom_xmat[g,6:])@m.geom_size[g]>0:
                mj.mj_subtreeVel(m,d)
                P,V,A,_ = refs
                err = d.subtree_com[1,1]-P[j,1]+.32*(d.subtree_linvel[1,1]-V[j,1])
                if abs(err)>.012 or offset[i]:
                    goal = np.clip(.5*err,-.09,.09) if abs(err)>.012 else 0.
                    limit = 2.*(left*dt)**2
                    change = np.clip(goal-offset[i],-limit,limit)
                    active = (j,left,offset[i],change)
                    used = k
        if active is not None:
            g = ids[i]
            if d.geom_xpos[g,2]-abs(d.geom_xmat[g,6:])@m.geom_size[g]<=0:
                active = None
        if active is not None:
            a,n,y,dy = active
            x = (j-a)/n
            offset[i] = y+dy*p.smooth(x)
            V[j,h] += dy*30*x**2*(1-x)**2/(n*dt)
            A[j,h] += dy*60*x*(1-x)*(1-2*x)/(n*dt)**2
            if j==a+n:
                active = None
        if refs:
            refs[0][j,[22,28]] = [.115,-.115]+offset
        peak = max(peak,abs(offset[0]),abs(offset[1]))
        yield next(gait),peak

warnings = []
def trial(lead,at,impulse,adapt,states):
    warnings.clear()
    m = p.body.make_model()
    d = p.body.reset(m)
    ids = [m.geom(s+"_sole").id for s in p.sides]
    chest = d.body("chest").xmat
    gait = placement(m,d,lead,ids) if adapt else p.walker(m,d,.45,lead)
    L = np.zeros((len(p.time),16))
    clips = other = 0
    first = None
    peak = delta = 0.
    spec = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,spec))
    for j,t in enumerate(p.time):
        if j<=at or not impulse:
            mj.mj_getState(m,d,state,spec)
            if not impulse and not adapt:
                states.append(state.tobytes())
            else:
                assert states[j]==state.tobytes()
        if j==at and impulse:
            mj.mj_forward(m,d)
            mj.mj_subtreeVel(m,d)
            before = float(d.subtree_linvel[1,1])
            p.body.push(m,d,impulse)
            mj.mj_subtreeVel(m,d)
            delta = m.body_subtreemass[1]*(d.subtree_linvel[1,1]-before)
            assert abs(delta-impulse)<1e-8
        mj.mj_step1(m,d)
        r = L[j]
        r[:3] = d.qpos[:3]
        r[3] = np.linalg.norm(d.qvel[:3])
        r[4] = np.degrees(np.arccos(np.clip(chest[8],-1,1)))
        r[5:7] = d.geom_xpos[ids,0]
        r[7:9] = d.geom_xpos[ids,2]-abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]]
        r[15] = max(abs(d.geom_xpos[ids,1]-[.115,-.115]))
        prior = peak
        if adapt:
            hit,peak = next(gait)
        else:
            hit = next(gait)
        mj.mj_step2(m,d)
        if warnings:
            # Discard the invalid step and never score an automatic reset.
            assert "QACC" in str(warnings)
            j -= 1
            peak = prior
            break
        if len(hit):
            clips += 1
            if first is None:
                first = j-at
        r[13:15] = d.ctrl@d.ctrl,max(abs(d.ctrl))
        for c in d.contact:
            a = c.efc_address
            if a<0 or 0 not in c.geom:
                continue
            g = sum(c.geom)
            f = d.efc_force[a]
            if g not in ids:
                other += int(f>0)
                continue
            i = ids.index(g)
            r[9+i] += f
            r[11+i] += f*np.hypot(*d.efc_vel[a+1:a+3])
        if r[2]<.65:
            break
    L = L[:j+1]
    assert j>=at and np.isfinite(L).all() and (warnings or abs(d.time-(j+1)*dt)<1e-7)
    F = L[:,9:11]
    slip = dt*(L[:,11:13]/np.maximum(F,1e-12)).sum(0)
    air = int(sum(F.sum(1)<1))
    rms = np.sqrt(L[:,13].mean()/27)
    tail = [min(L[-250:,2]),max(L[-250:,3]),max(L[-250:,4]),F[-250:].min()]
    full = j+1==len(p.time) and min(L[:,2])>=.65
    stable = full and tail[0]>=.85 and tail[1]<=.05 and tail[2]<=8 and tail[3]>=100
    if not impulse:
        vals = dict(xy=list(L[-1,:2]),slip=list(slip),tail=tail[:3],tailMinN=tail[3],
                    peakN=F.max(),clipTicks=clips,rmsNm=rms,peakNm=max(L[:,14]),
                    minZ=min(L[:,2]),peakTilt=max(L[:,4]),afterStop=L[-1,0]-L[stop,0])
        assert all(p.compact(x)==old["trials"][5+lead][k] for k,x in vals.items())
    events = []
    for i in (0,1):
        z = L[:,7+i]
        edges = np.diff(((z>0)&(F[:,i]==0)).astype(int))
        for a in np.flatnonzero(edges==1):
            if a<at:
                continue
            ends = np.flatnonzero(edges[a+1:]==-1)
            if not len(ends):
                continue
            b = int(a+2+ends[0])
            if b>stop+60 or b-a-1<20 or max(z[a+1:b])<.01:
                continue
            load = max((min(F[k:k+30,i]) for k in range(b,min(b+51,len(L)-29))),default=0)
            good = L[b,5+i]-L[a,5+i]>=.03 and L[b,5+i]-L[b,6-i]>=.03 and load>=100
            events.append((b,i,good,load))
    best = run = 0
    prev = -1
    loads = []
    for b,i,good,load in sorted(events):
        run = (run+1 if i!=prev else 1) if good else 0
        if good:
            loads.append(load)
        best = max(run,best)
        prev = i
    dx = L[min(j,stop),0]-L[at,0]
    vx = dx/((stop-at)*dt) if j>=stop else None
    fail = "".join(c for c,b in zip("DFBWPASO",(
        warnings,min(L[:,2])<.65,not stable,best<3,vx is None or vx<.30 or dx<.6,
        air>10,max(slip)>=.05,other)) if b)
    if impulse:
        assert sum(L[at-1,9:11]>=1)==1
    return [delta,j,best,min(loads,default=0),dx,vx,L[-1,1]-L[at,1],
            min(L[:,2]),max(L[:,4]),air,*slip,clips,first,rms,max(L[:,14]),
            peak,max(L[:,15]),F.max(),other,tail if full else None,fail]

schema = dict(dt=dt,dev=dev,fresh=fresh,speed=.45,stop=stop*dt,
    push="body.push on chest at right_upper_arm origin, signed +y Ns, single support",
    pair="tick lead(0 left) Ns equalStates original adjusted. Zero indexed at dev[0]",
    equality="integration bytes vs unpushed through pre-impulse tick inclusive, whole zero runs",
    row="measuredNs endTick steps minLandingN dx vx dy minZ peakTilt airTicks slipL slipR clipTicks firstClipDelayTicks rmsNm peakNm targetY actualY peakFootN otherContacts tail fail",
    scope="SI and degrees. dx,vx push to stop or dx to failure and null vx. dy push to end. Other extrema from reset. Y peaks absolute sole offsets from lanes",
    steps="alternating full flights after push landing by 5.92, >=40ms >=1cm >=3cm forward and ahead, >=100N for 60ms starting within 100ms",
    tail="last .5s minZ maxSpeed maxTilt minFootN, null on fall/divergence",
    fail="empty pass. D QACC divergence F z<.65 B tail outside .85/.05/8/100 W steps<3 P dx<.6 or vx<.30 or short A air>10 S weighted slip>=.05 O other support",
    checks="measured momentum within 1e-8 Ns. Zero metrics match pilot. Clipping diagnostic")

def compact(x):
    if isinstance(x,list):
        return [compact(v) for v in x]
    return round(float(x),5) if isinstance(x,(float,np.floating)) else x

def main():
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"pairs":[')
    sep = ""
    for lead in (0,1):
        states = []
        for at in dev+fresh:
            for u in ([0] if at==dev[0] else [])+[5,-5,15,-15,30,-30]:
                pair = [trial(lead,at,u,a,states) for a in (False,True)]
                if not u:
                    assert p.compact(pair[0])==p.compact(pair[1]) and not pair[0][-1]
                row = [at,lead,u,at+1 if u else len(states),*pair]
                print(sep+json.dumps(compact(row),separators=(",",":"),allow_nan=False))
                sep = ","
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(warnings.append)
    try:
        main()
    finally:
        mj.set_mju_user_warning(None)
