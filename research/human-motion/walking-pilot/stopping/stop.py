"""Run from checkout root with the original pilot and metrics one level up."""
import sys, json, hashlib, types
from pathlib import Path
import numpy as np
import mujoco as mj

base = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import pilot as p

def check(path,digest):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==digest

check(base/"pilot.py","e229bfd35d4e7e0d715094c5f4e73ad608ec734bb5ce792f56f0ba531c4c110b")
check(base/"metrics.json","aed6c940f61b3a932562d355c1d26bf38ed57d44889bba52e9a2764b2790b29f")
original = json.loads((base/"metrics.json").read_text())
check(Path("research/body/player.xml"),original["model"])
dt = p.dt
def tick(t):
    return round(t/dt)

def phase(j):
    return divmod(j-tick(p.start),tick(p.T))

def policy(m,d,v,lead,wait):
    # Reuse walker verbatim with private globals, initially no stop.
    env = dict(vars(p),stop=-1,n=None)
    gait = types.FunctionType(p.walker.__code__,env)(m,d,v,lead)
    pending = False
    def act(j,signal,previous):
        nonlocal pending
        pending |= signal
        if pending:
            k,u = phase(j)
            # Late transfer commits the next stride. Use the next landing.
            ready = 0<=u-tick(p.swing)<=tick(.08) and previous[(lead+k)%2]>=100
            if not wait or ready:
                env.update(stop=j*dt,n=k+1)
                pending = False
        return next(gait)
    return act

N = len(p.time)
H = tick(2.5)
def run(v,lead,kind,cue=None,ref=None):
    m = p.body.make_model()
    d = p.body.reset(m)
    act = policy(m,d,v,lead,kind=="wait")
    ids = [m.geom(s+"_sole").id for s in p.sides]
    chest = d.body("chest").xmat
    spec = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,spec))
    states = []
    log = np.zeros((N,13))
    slip = np.zeros((N,2))
    U = np.empty((N,27))
    clips = other = 0
    first = None
    for j in range(N if cue is None else cue+H):
        mj.mj_step1(m,d)
        if cue is None or j<=cue:
            mj.mj_getState(m,d,state,spec)
            if cue is None:
                states.append(state.tobytes())
            else:
                assert state.tobytes()==ref[0][j]
        r = log[j]
        r[:3] = d.qpos[:3]
        r[3:6] = d.qvel[:3]
        r[6] = np.degrees(np.arccos(np.clip(chest[8],-1,1)))
        r[7:9] = d.geom_xpos[ids,0]
        r[9:11] = d.geom_xpos[ids,2]-abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]]
        hit = act(j,j==cue,log[j-1,11:13])
        U[j] = d.ctrl
        if len(hit):
            clips += 1
            if first is None:
                first = [j,m.joint(1+hit[0]).name]
        mj.mj_step2(m,d)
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
            r[11+i] += f
            slip[j,i] += f*np.hypot(*d.efc_vel[a+1:a+3])
        if r[2]<.65:
            break
    L = log[:j+1]
    U = U[:j+1]
    assert np.isfinite(L).all() and abs(d.time-(j+1)*dt)<1e-7
    F = L[:,11:13]
    travel = dt*(slip[:j+1]/np.maximum(F,1e-12)).sum(0)
    speed = np.linalg.norm(L[:,3:6],axis=1)
    rms = np.sqrt(np.mean(U**2))
    tail = [min(L[-250:,2]),max(speed[-250:]),max(L[-250:,6]),F[-250:].min()]
    if kind=="scheduled" and v==.45:
        old = original["trials"][5+lead]
        vals = dict(xy=list(L[-1,:2]),slip=list(travel),tail=tail[:3],tailMinN=tail[3],
                    peakN=F.max(),clipTicks=clips,rmsNm=rms,peakNm=abs(U).max(),
                    minZ=min(L[:,2]),peakTilt=max(L[:,6]),afterStop=L[-1,0]-L[cue,0])
        assert all(p.compact(x)==old[k] for k,x in vals.items())
    if cue is None:
        assert len(L)==N and min(L[:,2])>=.65
        return (states,U,L),[v,lead,*L[-1,:2],*travel,clips,min(L[:,2]),speed[-1]]
    _,R,C = ref
    assert np.array_equal(U[:cue],R[:cue])
    def latency(mask):
        idx = np.flatnonzero(mask[cue:])
        return int(idx[0]) if len(idx) else None
    response = latency(abs(U-R[:j+1]).max(1)>1e-8)
    motion = latency(np.linalg.norm(L[:,3:6]-C[:j+1,3:6],axis=1)>.01)
    good = (speed<=.05)&(F.min(1)>=100)&(L[:,2]>=.85)&(L[:,6]<=8)
    full = j+1==cue+H and min(L[:,2])>=.65
    onset = H-int(np.cumprod(good[cue:][::-1]).sum())
    settled = onset if full and onset<=H-250 else None
    air = int(np.sum(F.sum(1)<1))
    side = max(abs(L[:,1]))
    fail = "".join(c for c,b in zip("FRBCASTY",(
        not full,response is None or response>375,settled is None,clips,
        air>10,max(travel)>=.05,other,side>=.1)) if b)
    land = []
    for i in (0,1):
        z = L[:,9+i]
        edges = np.diff(((z>0)&(F[:,i]==0)).astype(int))
        for a in np.flatnonzero(edges==1):
            ends = np.flatnonzero(edges[a+1:]==-1)
            if not len(ends):
                continue
            b = int(a+2+ends[0])
            if b<cue or b-a-1<20 or max(z[a+1:b])<.01:
                continue
            force = max((min(F[k:k+30,i]) for k in range(b,min(b+51,len(L)-29))),default=0)
            land.append([b-cue,i,L[b,7+i]-L[b,8-i],round(float(force),1)])
    return [kind,cue,*phase(cue),int(sum(F[cue-1]>=1)),cue+1,j+1-cue,
            response,motion,settled,L[-1,0]-L[cue,0],L[-1,1]-L[cue,1],
            C[cue+H-1,0]-C[cue,0],side,*travel,air,other,clips,first,rms,
            abs(U).max(),min(L[:,2]),max(L[:,6]),tail if full else None,sorted(land),fail]

dev = [1875,2050,2088]
test = [1568,2039,2503,1842,2592]
schema = dict(dt=dt,phase="zero-based swing index and tick, transfer starts tick 300",
    order="scheduled then devPairs then held out. Each pair now,wait. Empty fail passes",
    timing="cue,phase,observed,air,delays in ticks. supportBefore feet >=1N. equalStates includes cue",
    delays="first torque delta >1e-8 Nm, pelvis velocity delta >.01 m/s, stable through end >=.5s",
    stable="speed<=.05 z>=.85 tilt<=8 each foot>=100N. Null if incomplete or unconfirmed",
    limits="z>=.65 torqueDelay<=375 settledDelay<=1000 air<=10 slip<.05 maxAbsY<.1 zero clips/other",
    scope="dx dy from cue, continuedDx same full window. Slip force weighted. Extrema and slip from reset",
    continued="v lead x y slipL slipR clipTicks minZ endSpeed",
    row="policy cue step phase supportBefore equalStates observed torqueDelay motionDelay settledDelay dx dy continuedDx maxAbsY slipL slipR air other clipTicks firstClip rmsNm peakNm minZ peakTilt tail land fail",
    units="SI except degrees and ticks. Delays from cue. firstClip absolute tick and joint. 0 left",
    tail="last .5s minZ maxSpeed maxTilt minFootN",
    land="delay side aheadM best60msFloorN within100ms, after >=40ms air and >=1cm",
    fail="F fall/short R late torque B unsettled C clip A air S slip T other support Y lateral")
def suite():
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"groups":[')
    for h,(v,lead) in enumerate([(.45,0),(.45,1),(.30,0),(.30,1)]):
        ref,cont = run(v,lead,"go")
        rows = [run(v,lead,"scheduled",tick(p.stop),ref)]
        for cue in (dev if h==0 else [])+test:
            for kind in ("now","wait"):
                rows.append(run(v,lead,kind,cue,ref))
        obj = dict(continued=cont,devPairs=3 if h==0 else 0,rows=rows)
        print(("," if h else "")+json.dumps(p.compact(obj),separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    suite()
