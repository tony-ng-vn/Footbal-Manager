"""From checkout root. Frozen adjusted walking, 2 ms, one pitch projection."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
base = Path(__file__).resolve().parents[1]
lab = base.parents[1]/"load-audit"
sys.path.insert(0,str(lab))
import audit as a
mj,original = a.mj,a.action
norm = np.linalg.norm
for path,h in [
    (base/"budget.py","9788550d0674f6cfd06910ab3bd4dd14d6fe6b06a1eb932514e16a13f5f65548"),
    (base/"results.json","536bcd0b45e3a66f1a5302870853d602afef115640502c5313c4d421add1cbf5"),
    (lab/"audit.py","77c5fa47262a60601d81375ef7b5e3e3365085c7c2f64fa6f358c8ae8fbc5fd5"),
    (lab/"results.json","0172ad08d2a596ac8de379ee088d6d04666de218b5805ee67c33d2a658d7208b")]:
    assert hashlib.sha256(path.read_bytes()).hexdigest()==h
saved = json.loads((base/"results.json").read_text())["rows"]
old = json.loads((lab/"results.json").read_text())["pairs"]
mu = .85

def bounds(C,F):
    # c = axis cross (point-origin). Common horizontal reference.
    xy,z = C[:,:2],C[:,2]
    t = xy.mean(0)
    def span(ref):
        r = mu*norm(xy-ref,axis=1)
        return ref@F[:2]+F[2]*np.array([min(z-r),max(z+r)])
    return [mu*F[2]-norm(F[:2]),*span(t),*span(t*0)]

def geometry(m,d,f,i):
    side = a.p.sides[i]
    g = m.geom(side+"_sole").id
    joint = d.joint(side+"_ankle_pitch")
    o,e = joint.xanchor.copy(),joint.xaxis.copy()
    assert norm(o-d.xpos[f["feet"][i]])<1e-10
    cs = [c for c in d.contact if c.efc_address>=0 and 0 in c.geom and g in c.geom]
    if not cs:
        return
    for c in cs:
        assert c.dim==3 and np.allclose(c.friction[:2],mu)
        assert c.geom[0]==0 and np.allclose(c.frame[:3],[0,0,1])
    P = np.array([c.pos for c in cs])
    C = np.cross(e,P-o)
    w = f["w"] if i==0 else 1-f["w"]
    R = w*f["wrench"]
    return o,e,cs,P,C,R,bounds(C,R[:3])

def project(m,d,f,raw):
    delta = np.zeros(m.nv)
    for i in range(2):
        if f["wrench"][2]<0 or f["w"]==i:
            continue
        info = geometry(m,d,f,i)
        if info is None:
            continue
        o,e,cs,P,C,R,b = info
        lo,hi = b[1:3] if b[0]>=0 else b[3:]
        t = e@R[3:]
        h = 24+6*i
        delta += f["J"][h:h+3].T@(e*(np.clip(t,lo,hi)-t))
    raw -= delta[6:]
    d.ctrl[:] = np.clip(raw,*m.actuator_ctrlrange.T)
    return norm(delta[:6])

class Trial:
    def __init__(self,b,u):
        self.i = 1-b
        self.tick = 1635 if b else 1736
        self.snap = next(r[-1] for r in saved if r[1:3]==[b,u])
        self.effort,self.root = [],[]
        self.info = None

    def __getattr__(self,name):
        return getattr(mj,name)

    def action(self,m,d,gait,prev,on):
        out = original(m,d,gait,prev,False)
        f = gait.gi_frame.f_locals["gait"].gi_frame.f_locals
        self.j = f["j"]
        self.root.append(project(m,d,f,out[2]) if on else 0.)
        self.effort.append(d.ctrl.copy())
        self.check = None
        self.record = False
        if not on:
            k = 20+6*self.i
            if self.j==self.tick:
                self.info = geometry(m,d,f,self.i)
                assert abs(self.info[1]@self.info[5][3:]-out[1][self.i,k])<1e-7
                self.record = True
            for r in self.snap:
                if self.j==r[0]:
                    self.check = (r,k,f["dd"][k+6],out[2][k],out[1][self.i,k])
        return out

    def mj_step2(self,m,d):
        mj.mj_step2(m,d)
        if self.check:
            r,k,dd,raw,v = self.check
            ground = (d.efc_type>=5)
            G = d.efc_J.reshape(-1,m.nv)[ground].T@d.efc_force[ground]
            vals = [dd,d.qacc[k+6],raw,d.ctrl[k],v,G[k+6]]
            assert [float("%.6g"%x) for x in vals]==[r[j] for j in (1,2,7,8,9,10)]
        if not self.record:
            return
        o,e,cs,P,C,R,b = self.info
        forces = []
        witness = 0.
        k = 26+6*self.i
        for c in cs:
            z = slice(c.efc_address,c.efc_address+3)
            f = d.efc_force[z]
            F = c.frame.reshape(3,3).T@f
            assert norm(F[:2])<=mu*F[2]+1e-6 and F[2]>=0
            forces.append(F)
            witness += f@d.efc_J.reshape(-1,m.nv)[z,k]
        F = np.sum(forces,0)
        M = np.cross(P-o,forces).sum(0)
        t = e@M
        s = bounds(C,F)
        assert abs(t-witness)<1e-7 and s[1]-1e-6<=t<=s[2]+1e-6
        v = e@R[3:]
        assert R[2]>=0
        self.audit = [self.tick,o,e,P,forces,R,v,b,F,M,t,witness,s]
        self.outside = v<b[1]-1e-6 or v>b[2]+1e-6

def tidy(x):
    if isinstance(x,np.integer):
        return int(x)
    if isinstance(x,np.ndarray):
        return tidy(x.tolist())
    if isinstance(x,list):
        return [tidy(i) for i in x]
    return float("%.8g"%x) if isinstance(x,(float,np.floating)) else x

def main():
    cases = sorted([r for r in old if r[2] in (0,5) or tuple(r[:3]) in a.s.cases],
                   key=lambda r:abs(r[2]))
    assert len(cases)==6
    pairs = [[] for r in cases]
    rows,geo = [],[]
    test = False
    stage = "audit"
    for on in (0,1):
        if on and not test:
            break
        for n,(at,b,u,ref,_) in enumerate(cases):
            t = Trial(b,u)
            a.action,a.mj = t.action,t
            r = a.s.tidy(a.run((at,b,u),on,pairs[n]))
            U = np.array(t.effort[:r[1]+1])
            roots = t.root[:len(U)]
            arm = [r,np.sqrt(np.mean(U**2)),abs(U).max(),max(roots),sum(x>1e-9 for x in roots)]
            if not on:
                assert r==ref
                rows.append([at,b,u,arm])
                geo.append(t.audit)
                if abs(u)==15 and t.outside:
                    test = True
            else:
                rows[n].append(arm)
                if n in (1,3,5):
                    stage = ("quiet","controls","complete")[n//2]
                    if n<5 and any(x[4][0][0]!="P" or x[4][0][5] or
                                   (n==1 and x[4][0][10]) for x in rows[:n+1]):
                        break
    schema = dict(stage=stage,dt=.002,mu=mu,dim=3,
        case="tick lead0Left signedNs baseline optionalProjected. zero scored from 1230",
        arm="audit rmsNm peakNm peakRootMomentNm residualTicks",
        audit="status end minZ invalidTickZ jumpFirst jumps firstStateDiffThroughPrepushOrQuiet firstCtrlChange changedTicks firstClip clips steps loadN dx vx slipL slipR airTicks tail codes",
        tail="last .5s minZ maxSpeed maxTiltDeg minFootN. DFBWPASO invalid fall balance steps progress air slip other",
        geometry="same order baseline tick ankle axis activePoints forces virtualForceMoment virtualPitch bounds solvedF solvedMoment pitch JtPitch bounds",
        bounds="diskSlackN fixedFlo hi fixedFzLo hi. moments about ankle Nm. world xyz SI ground on foot")
    print('{"schema":'+json.dumps(schema,separators=(",",":")))
    for key,items in (("pairs",rows),("geometry",geo)):
        print(',"'+key+'":[')
        for i,r in enumerate(items):
            print(("," if i else "")+json.dumps(tidy(r),separators=(",",":"),allow_nan=False))
        print("]")
    print("}")

if __name__=="__main__":
    mj.set_mju_user_warning(a.warnings.append)
    try:
        main()
    finally:
        a.action,a.mj = original,mj
        mj.set_mju_user_warning(None)
