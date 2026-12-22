"""From checkout root. Observer for frozen adjusted walks, 2 ms."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
root = Path(__file__).resolve().parents[1]/"load-audit"
sys.path.insert(0,str(root))
for name,h in [
    ("audit.py","77c5fa47262a60601d81375ef7b5e3e3365085c7c2f64fa6f358c8ae8fbc5fd5"),
    ("results.json","0172ad08d2a596ac8de379ee088d6d04666de218b5805ee67c33d2a658d7208b")]:
    assert hashlib.sha256((root/name).read_bytes()).hexdigest()==h
import audit as a
mj,action = a.mj,a.action
norm = np.linalg.norm
ix = np.array([18,19,20,24,25,26])
dof = ix+6
knees = dof[[0,3]]

def bend(d,side):
    h,k,b = [d.joint(side+"_"+j).xanchor for j in ("hip_pitch","knee","ankle_pitch")]
    u,v = k-h,b-k
    return np.degrees(np.arctan2(norm(np.cross(u,v)),u@v))

def extrema(s):
    return [s[-1],s[0],s[0]/s[-1]]

class Observe:
    def __init__(self,lead):
        self.lo,self.hi = (1615,1643) if lead else (1720,1740)
        self.rows = []
        self.late = []
        self.current = None

    def __getattr__(self,name):
        return getattr(mj,name)

    def read(self,m,d,gait,prev,on):
        assert not on
        out = action(m,d,gait,prev,on)
        f = gait.gi_frame.f_locals["gait"].gi_frame.f_locals
        j = f["j"]
        self.current = None
        if j<self.lo:
            return out
        J,B = f["J"],f["B"]
        if j>self.hi:
            self.late.append([j,np.linalg.cond(J)])
            return out
        rhs = f["acc"]-((J-f["old"])@d.qvel)/a.p.dt
        dd = f["dd"]
        U,S,Vt = np.linalg.svd(J)
        b6 = np.linalg.svd(B[:,:6].T,compute_uv=False)
        full = np.linalg.svd(B,compute_uv=False)
        # Normalization by 1 m and 1 rad leaves SI numbers unchanged.
        weak = abs(U[:,-1]@rhs)/S[-1]
        assert np.isclose(weak,abs(Vt[-1]@dd),atol=1e-8)
        raw = out[2]
        self.current = (J,rhs,[j,*extrema(S),*extrema(b6),*extrema(full),
            *[bend(d,b) for b in a.p.sides],*abs(Vt[-1,knees]),norm(rhs),
            norm(dd),weak,weak/norm(dd),norm(J@dd-rhs),int(sum(raw!=d.ctrl)),
            *dd[dof],*raw[ix],*d.ctrl[ix]])
        return out

    def mj_step2(self,m,d):
        mj.mj_step2(m,d)
        if self.current is not None:
            J,rhs,r = self.current
            assert np.array_equal(d.actuator_force,d.ctrl)
            self.rows.append(r+[*d.qacc[dof],norm(J@d.qacc-rhs)])

def peak(x,i):
    j = x[:,i].argmax()
    return [int(x[j,0]),x[j,i]]

def first(x,test):
    return int(x[test,0][0]) if test.any() else None

def summary(o,r):
    x = np.array(o.rows[:-1])
    assert np.array_equal(x[:,0],np.arange(o.lo,o.hi))
    spec = []
    for i in (1,4,7):
        spec.append([min(x[:,i]),max(x[:,i+1]),*peak(x,i+2)])
    clips = [first(x,x[:,19]>0)]
    clips += [first(x,x[:,26+i]!=x[:,32+i]) for i in range(6)]
    pre = [len(x),spec,*x[:,10:12].min(0),*x[:,12:14].max(0),
           *[peak(x,i) for i in (14,15,16,17,18,44)],clips]
    late = np.array([t for t in o.late if t[0]<(r[4] or r[1]+1)])
    return pre,[len(late),first(late,late[:,1]>=1000),*peak(late,1)]

def compact(v):
    if isinstance(v,list):
        return [compact(t) for t in v]
    return float("%.6g"%v) if isinstance(v,(float,np.floating)) else v

def main():
    src = json.loads((root/"results.json").read_text())
    runs = {}
    for at,b,u,old,_ in src["pairs"]:
        o = Observe(b)
        a.action,a.mj = o.read,o
        r = a.s.tidy(a.run((at,b,u),0,[]))
        assert r==old and a.s.tidy(a.traces[-1])==next(
            t for t in src["traces"] if t[:3]==[b,u,0])
        runs[b,u] = o,r
    assert len(runs)==8
    rows = []
    for (b,u),(o,r) in runs.items():
        pre,late = summary(o,r)
        x = np.array(o.rows[:-1])
        cond = lambda shot: np.array(runs[b,shot][0].rows[:-1])[:,3]
        ratio = x[:,3]/np.maximum(cond(0),cond(5))
        near = (x[:,10:12]<=10)&(x[:,12:14]>=.3)
        hit = first(x,near.any(1)&(ratio>=2)&(x[:,17]>=.5))
        picks = {0,len(x)}
        if (b,u) in [(1,15),(0,-15)]:
            picks.update([len(x)-1,int(x[:,3].argmax()),int(x[:,16].argmax())])
        samples = [o.rows[i] for i in sorted(picks)]
        rows.append([o.lo,b,u,r,pre,max(ratio),hit,late,compact(samples)])
    schema = dict(row="windowStart lead0Left Ns audit pre maxRatio firstHit late samples",
        audit="status end minZ invalid jump jumps diff firstChange changes firstClip clips steps loadN dx vx slipsLR airTicks tail codes",
        tail="last .5s minZ maxSpeed maxTiltDeg minFootN. P pass F fall Z negative Q warning",
        units="2ms SI. 1m 1rad references. bend deg from straight via world hip knee ankle. KRP knee ankleRoll anklePitch left then right",
        pre="strictly before lead1 tick1643 or lead0 tick1740. n spectra minBendLR maxAbsWeakVectorKneeLR peaks(rhs dd weak fraction residual actualResidual) firstClipAnyThenKRP",
        spectra="J BrootTranspose B. each minS maxS tickMaxCond maxCond. peaks [tick,value]",
        test="ratio condJ/max(quiet,+5) same tick. hit ratio>=2 fraction>=.5 and same knee bend<=10 vector>=.3",
        late="after marker before jump or invalid through last retained. n firstCond>=1000 tickMax maxCondJ",
        sample="tick (smin smax cond)x3 bendLR absWeakKneeLR rhs dd weak fraction residual clipCount ddKRP requestNmKRP motorNmKRP qaccKRP actualResidual",
        norms="L2. weak=abs(uMin dot rhs)/smin. residual=norm(J@accel-rhs). qacc solved for current interval")
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"rows":[')
    for i,row in enumerate(rows):
        print(("," if i else "")+json.dumps(compact(row[:3])+[row[3]]+compact(row[4:]),separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(a.warnings.append)
    try:
        main()
    finally:
        a.action,a.mj = action,mj
        mj.set_mju_user_warning(None)
