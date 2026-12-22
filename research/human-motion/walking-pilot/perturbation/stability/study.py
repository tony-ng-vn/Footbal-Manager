"""From repo root. Deterministic JSON on stdout, paired wall times on stderr."""
import sys, json, time, hashlib
from pathlib import Path
import numpy as np
import mujoco as mj

base = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import diagnostic as g
import push as q
import pilot as p

for name,key in [
    ("diagnostic.py","190005ec5e4c7c1011af611f00cfc63cf805cd005896ddb216abc8c147af9971"),
    ("diagnostic.json","ace7ad04f339ba1942249167d97fc2a1b7f46af9d2b15a10e28efb59a2bd10d4"),
    ("anomaly.py","c25230bac5dde9db70b043fcce64399c20a5c3d34557ed8fb56567bab0f206be"),
    ("anomaly.json","5c625546f77391077314236911c01e10d725b6e3a2b2232aa09dc41cf695ef43")]:
    assert q.sha(base/name)==key
known = json.loads((base/"anomaly.json").read_text())["rows"]
cases = [(1615,1,15),(1720,0,-15)]
smaller = cases+[(1615,0,-5),(1720,1,-5),(1720,0,-5)]
warn = []
names = {}
def joint(m,i):
    names[int(i)] = m.joint(int(i)+1).name
    return int(i)

def snap(m,d,k,clips,work,prev):
    # qM, subtree COM, qpos and qvel belong to the start of this interval.
    v = d.qvel
    mv = np.empty_like(v)
    mj.mj_mulM(m,d,mv,v)
    ke = .5*(v@mv)
    E = ke-m.body_subtreemass[1]*(m.opt.gravity@d.subtree_com[1])
    pos = d.qpos[7:]
    gap = np.maximum(m.jnt_range[1:,0]-pos,pos-m.jnt_range[1:,1])
    i = abs(v[6:]).argmax()
    l = gap.argmax()
    res = E-work-prev if prev is not None else 0.
    return [k,joint(m,i),v[6+i],joint(m,l),max(0.,gap[l]),ke,E,work,res,clips]

def finish(m,d,r):
    # Solver output for the interval starting at r[0].
    a = d.qacc[6:]
    i = abs(a).argmax()
    n = int(d.solver_niter.max())
    normal = pen = 0.
    for c in d.contact:
        pen = max(pen,-c.dist)
        if c.efc_address>=0:
            normal = max(normal,d.efc_force[c.efc_address])
    limit = abs(d.efc_force[d.efc_type==3]).max(initial=0.)
    r.extend([joint(m,i),a[i],normal,pen,limit,abs(d.qfrc_constraint[6:]).max(),
              n,d.ncon,int((d.efc_type==3).sum())])

cols = [2,11,13,4,12,8,14,15,16]
def summarize(rows,detail):
    a = np.array(rows)
    def first(b):
        return int(a[b,0][0]) if b.any() else None
    x = abs(a[:,cols])
    x[:,5] = a[:,8]
    hit = [first(b) for b in (x[:,:6]>[20,5000,.005,.05,2000,5]).T]
    out = [hit,list(x.max(0))]
    if detail:
        picks = {0,1,len(a)-1,len(a)-2,len(a)-3}
        for k in (min((t for t in hit if t is not None),default=None),hit[5],first(x[:,5]>100)):
            if k is not None:
                picks.update([k-rows[0][0]+i for i in (-1,0,1)])
        out.append([rows[i] for i in sorted(picks) if 0<=i<len(a)])
    return out

def run(s,case,adj,old,refs,traces):
    at,lead,u = case
    m = p.body.make_model()
    h = m.opt.timestep = p.dt/s
    d = p.body.reset(m)
    ids = [m.geom(b+"_sole").id for b in p.sides]
    chest = d.body("chest").xmat
    gait = q.placement(m,d,lead,ids) if adj else p.walker(m,d,.45,lead)
    L = np.zeros((len(p.time)*s,13))
    state = np.empty(mj.mj_stateSize(m,mj.mjtState.mjSTATE_INTEGRATION))
    digest = hashlib.sha256()
    warn.clear()
    rows = []
    first = None
    jumps = other = clips = 0
    peak = work = 0.
    prev = None
    start = at*s
    # Same instrumented interval for all equal-duration timing cases.
    begin = 1615*s
    for k,r in enumerate(L):
        j,sub = divmod(k,s)
        if k<=max(start,1720*s):
            mj.mj_getState(m,d,state,mj.mjtState.mjSTATE_INTEGRATION)
            digest.update(state)
            if not u and k in (1615*s,1720*s):
                refs[s,lead,adj,k] = digest.digest()
        if k==start and u:
            assert digest.digest()==refs[s,lead,adj,k]
            mj.mj_forward(m,d)
            mj.mj_subtreeVel(m,d)
            v = float(d.subtree_linvel[1,1])
            p.body.push(m,d,u)
            mj.mj_subtreeVel(m,d)
            assert abs(m.body_subtreemass[1]*(d.subtree_linvel[1,1]-v)-u)<1e-8
        mj.mj_step1(m,d)
        mj.mj_getState(m,d,state,mj.mjtState.mjSTATE_INTEGRATION)
        r[:3] = d.qpos[:3]
        r[3] = np.linalg.norm(d.qvel[:3])
        r[4] = np.degrees(np.arccos(np.clip(chest[8],-1,1)))
        r[5:7] = d.geom_xpos[ids,0]
        r[7:9] = d.geom_xpos[ids,2]-abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]]
        if k:
            dist = np.linalg.norm(r[:3]-L[k-1,:3])
            peak = max(peak,dist)
            if dist>.1/s:
                jumps += 1
                if first is None:
                    first = k
        bad = "Z" if r[2]<0 else ""
        if not np.isfinite(state).all():
            bad += "N"
            break
        if abs(d.time-k*h)>1e-7:
            bad += "C"
        if not sub:
            hit = next(gait)
            clipped = len(hit[0] if adj else hit)
        if k==start or k==begin:
            prev = None
            work = 0.
        watch = begin<=k<=2305*s and first is None
        if watch:
            pos = d.qpos[7:].copy()
            rec = snap(m,d,k,clipped,work,prev)
            prev = rec[6]-work
        mj.mj_step2(m,d)
        if warn:
            bad += "Q" if "QACC" in str(warn) else "!"
        if abs(d.time-(k+1)*h)>1e-7:
            bad += "C"
        if bad and bad!="Z":
            break
        if watch:
            finish(m,d,rec)
            rows.append(rec)
            work += d.ctrl@(d.qpos[7:]-pos)
        clips += int(not sub and clipped>0)
        for c in d.contact:
            a = c.efc_address
            if a<0 or 0 not in c.geom:
                continue
            f = d.efc_force[a]
            b = sum(c.geom)
            if b not in ids:
                other += int(f>0)
                continue
            i = ids.index(b)
            r[9+i] += f
            r[11+i] += f*np.hypot(*d.efc_vel[a+1:a+3])
        if bad or r[2]<.65:
            break
    # Retain archived endpoint convention only to check the old gate.
    end = k-int(bool(bad and bad!="Z"))
    L = L[:end+1]
    F = L[:,9:11]
    slip = h*(L[:,11:13]/np.maximum(F,1e-12)).sum(0)
    air = int(np.sum(F.sum(1)<1))
    low = min(L[:,2])
    full = len(L)==len(p.time)*s and low>=.65
    tail = L[-250*s:]
    bal = [min(tail[:,2]),max(tail[:,3]),max(tail[:,4]),F[-250*s:].min()]
    stable = full and bal[0]>=.85 and bal[1]<=.05 and bal[2]<=8 and bal[3]>=100
    dx = L[min(end,q.stop*s),0]-L[start,0]
    vx = dx/((q.stop-at)*p.dt) if end>=q.stop*s else None
    g.at = at  # Only the scoring window for diagnostic.steps.
    best,load = g.steps(L,F,s)
    gate = "".join(c for c,b in zip("DFBWPASO",(
        warn,low<.65,not stable,best<3,vx is None or vx<.30 or dx<.6,
        air>10*s,max(slip)>=.05,other)) if b)
    if s==1:
        for i,v in enumerate([end,best,load,dx,vx,L[-1,1]-L[start,1],low,
                              max(L[:,4]),air,*slip,clips],1):
            assert q.compact(v)==old[i],(case,adj,i,v,old[i])
        assert gate==old[-1]
    status = bad or ("F" if low<.65 else "T" if gate else "P")
    if adj and case in cases:
        a = known[cases.index(case)]
        if s==1:
            assert first==a["jump"][0][0] and k==a["invalid"][0]
        traces.append([s,at,*summarize([r for r in rows if r[0]>=start],s==1)])
    if adj and not u and s==1:
        a = next(x for x in known if x["case"][1]==lead)
        traces.append([0,a["case"][0],*summarize([r for r in rows if
                       a["case"][0]<=r[0]<a["jump"][0][0]],False)])
    result = [s,at,lead,adj,u,status,first,jumps,peak,end,low,gate]
    if full:
        result += [best,load,dx,vx,*slip,air,*bal]
    elif s!=1:
        result += [best,load,dx,vx,*slip,air]
    if bad:
        result.append([k,min(L[:k,2]),warn[:1]])
    return result

def tidy(x):
    if isinstance(x,list):
        return [tidy(i) for i in x]
    if isinstance(x,np.integer):
        return int(x)
    return round(float(x),5) if isinstance(x,(float,np.floating)) else x

def main():
    m = p.body.make_model()
    schema = dict(row="s pushTick lead adjusted Ns status jumpFirst jumpCount maxJumpM archiveStyleEnd minZ gate",
        units="SI tilt degrees. h=.002/s. pushTick at 500Hz, other ticks physics. zero scored from tick 1230",
        extra="full or finer append steps loadN dx vx slipL slipR airTicks. full also tail minZ maxSpeed maxTilt minFootN. invalid appends [tick,earlierMinZ,warnings]",
        status="Z negative N nonfinite Q QACC C clock ! other warning override F height T other fail P pass. jump>.1/s independent",
        gate="push codes. 2ms archive fields asserted. Negative included in archive style only, reset excluded",
        trace="s pushTick first6Crossings max9 samples(optional). s=0 matched 2ms zero. adjusted push to before jump or end capped at 4.61",
        markers="absV>20 absA>5000 penetration>.005 limitRad>.05 normalN>2000 residualJ>5. maxima also limitNm constraintNm iterations",
        sample="tick fastId rad/s limitId excessRad KE E work residual clipCount accelId rad/s2 maxPointN penetrationM limitNm constraintNm iters ncon nLimit",
        timing="pre pose velocity energy. signed work through previous step sum tau*dq from postshot. residual=dE-dW. clip and solver for step starting here",
        solver=[mj.mjtSolver(m.opt.solver).name,m.opt.iterations,m.opt.tolerance,m.opt.ls_iterations,m.opt.disableflags,m.opt.enableflags])
    refs,traces,rows = {},[],[]
    for s in (1,2,4):
        costs = []
        for at,lead,u,_,orig,alt in g.archive:
            case = (at,lead,u)
            if u and case not in smaller and (s!=1 or at not in q.fresh):
                continue
            for adj,old in enumerate((orig,alt)):
                t = time.perf_counter()
                row = run(s,case,adj,old,refs,traces)
                elapsed = time.perf_counter()-t
                if not u or case in smaller[2:4]:
                    costs.append([at,lead,adj,u,row[9]+1,round(elapsed,4)])
                rows.append(tidy(row))
        print(s,costs,file=sys.stderr,flush=True)
    assert len(rows)==80
    schema["joints"] = names
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"rows":[')
    for i,r in enumerate(rows):
        print(("," if i else "")+json.dumps(r,separators=(",",":"),allow_nan=False))
    print('],"traces":[')
    for i,r in enumerate(traces):
        print(("," if i else "")+json.dumps(tidy(r),separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(warn.append)
    try:
        main()
    finally:
        mj.set_mju_user_warning(None)
