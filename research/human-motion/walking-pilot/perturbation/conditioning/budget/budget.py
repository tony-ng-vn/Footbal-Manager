"""Six frozen prefixes. Run from checkout root with conditioning archive."""
from pathlib import Path
import sys,json,hashlib
import numpy as np
base = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(base.parent/"load-audit"),str(base.parent)]
import audit as a
from conditioning import study as c
mj = a.mj
for name,h in [
    ("study.py","9943ce49dd903cae363b1478c54cc81b369e2f3d6452e99f1846d5d0695f2b6c"),
    ("results.json","7a8abde9efe9a02a64d55731e8e984227dcbaa2a2f481bebd6a4ea4f900b3d71")]:
    assert hashlib.sha256((base/name).read_bytes()).hexdigest()==h
archive = json.loads((base/"results.json").read_text())["rows"]
class Done(Exception):
    pass

def inf(v):
    return float(abs(v).max())

class Budget(c.Observe):
    def __init__(self,lead):
        super().__init__(lead)
        self.i = 26 if lead else 32
        self.data = []
        self.errors = []

    def read(self,m,d,gait,prev,on):
        out = super().read(m,d,gait,prev,on)
        if self.current is not None:
            f = gait.gi_frame.f_locals["gait"].gi_frame.f_locals
            M = np.empty((m.nv,m.nv))
            mj.mj_fullM(m,M,d.qM)
            assert not d.xfrc_applied.any() and not d.qfrc_applied.any()
            self.pre = (M,d.qfrc_bias.copy(),d.qfrc_passive.copy(),f["dd"].copy(),
                        np.r_[np.zeros(6),out[2]],f["B"].T@f["wrench"],d.qvel.copy())
        return out

    def mj_step2(self,m,d):
        super().mj_step2(m,d)
        if self.current is None:
            return
        j = self.rows[-1][0]
        M,b,p,dd,raw,V,vel = self.pre
        i = self.i
        A = d.qfrc_actuator.copy()
        q = d.qacc.copy()
        assert np.array_equal(A,np.r_[np.zeros(6),d.ctrl])
        assert np.array_equal(d.ctrl,np.clip(raw[6:],*m.actuator_ctrlrange.T))
        J = d.efc_J.reshape(-1,m.nv)
        kind = d.efc_type
        contact = kind>=int(mj.mjtConstraint.mjCNSTR_CONTACT_FRICTIONLESS)
        ground = np.zeros(len(kind),bool)
        for k in np.flatnonzero(contact):
            ground[k] = 0 in d.contact[d.efc_id[k]].geom
        def force(mask):
            return J[mask].T@d.efc_force[mask]
        G,H,O = force(ground),force(contact&~ground),force(~contact)
        C = G+H+O
        # Full-vector checks before decomposition. Residual signs are M*a - RHS.
        rhs = np.column_stack([raw+V+p-b,A+C+p-b])
        acc = np.column_stack([dd,q])
        res = M@acc-rhs
        err = np.linalg.solve(M,rhs)-acc
        checks = [inf(C-d.qfrc_constraint),inf(res[:,0]),inf(res[:,1]),
                  inf(err[:,0]),inf(err[:,1])]
        for k in range(2):
            checks.append(inf(err[:,k])/max(1.,inf(acc[:,k])))
        assert checks[0]<1e-7 and checks[5]<1e-8 and checks[6]<.01
        clip = A-raw
        diff = q-dd
        R = res[:,1]-res[:,0]
        # Local mass row: move off-diagonal inertia to the right.
        couple = -M@diff+M.diagonal()*diff
        terms = np.array([clip,G+H-V,O,couple,R])
        checks.append(inf(terms.sum(0)/M.diagonal()-diff))
        # Full inverse: coupling already included. Separate focal clip sources.
        src = np.zeros((3,m.nv))
        for k,l in enumerate((i,i-1,i-2)):
            src[k,l] = clip[l]
        sources = np.vstack([src,clip-src.sum(0),G,H,-V,O,R])
        inv = np.linalg.solve(M,sources.T)
        checks.append(inf(inv.sum(1)-diff))
        assert max(checks[-2:])<1e-7
        self.errors.append(checks)
        self.data.append([j,dd[i],q[i],(d.qvel[i]-vel[i])/m.opt.timestep,
            M[i,i],b[i],p[i],raw[i],A[i],V[i],G[i],H[i],O[i],
            *terms[:,i],*(terms[:,i]/M[i,i]),*inv[i],*clip[[i-2,i-1]]])
        if j==self.hi-1:
            raise Done

def run(row):
    at,lead,u,old,pre,_,_,_,samples = row
    o = Budget(lead)
    a.mj,a.action = o,o.read
    try:
        a.run((at if u else 1230,lead,u),0,[])
    except Done:
        pass
    x = np.array(o.rows)
    assert np.array_equal(x[:,0],np.arange(at,o.hi))
    saved = [r for r in samples if r[0]<o.hi]
    for r in saved:
        assert c.compact(o.rows[r[0]-at])==r
    first = lambda mask:c.first(x,mask)
    clips = [first(x[:,19]>0)]+[first(x[:,26+k]!=x[:,32+k]) for k in range(6)]
    assert clips==pre[-1] and clips[0]==old[9]
    assert c.compact([c.peak(x,k) for k in (14,15,16,17,18,44)])==pre[6:12]
    y = np.array(o.data)
    v,w = y[:,1],y[:,2]
    gap = first(abs(w-v)>100)
    flip = first((w*v<0)&(np.minimum(abs(v),abs(w))>100))
    k = 1 if lead else 4
    onset = [*clips[:1],*clips[k:k+3],gap,flip]
    picks = {at,o.hi-1}
    if abs(u)==15:
        picks.update(onset)
    snaps = [r for r in o.data if r[0] in picks]
    return [at,lead,u,old[0],len(saved),onset,list(np.max(o.errors,axis=0)),snaps]

def main():
    rows = [run(r) for r in archive if r[2] in (0,5) or (r[1],r[2]) in [(1,15),(0,-15)]]
    assert len(rows)==6
    schema = dict(dt=.002,version=mj.__version__,
        case="windowStart lead0Left Ns archivedStatus matchedSamples onset errors snapshots. lead1 left pitch through 1642, lead0 right through 1739",
        onset="first clip any knee roll pitch, abs(qacc-dd)>100, opposite both abs>100. focal leg",
        errors="max abs all DOF ticks: constraint sum, requested solved force residuals, requested solved inverse errors, same relative to max(1,infNorm), row inverse closure",
        snapshot="tick dd qacc implicitDvDt Mii bias passive raw actuator virtual ground otherContact noncontact rowNm[5] rowAcc[5] inverseAcc[9] kneeClipNm rollClipNm",
        row="clip contactMinusVirtual noncontact coupling residual. add rowAcc to dd",
        inverse="pitchClip rollClip kneeClip restClip ground otherContact minusVirtual noncontact residual. add to dd separately",
        units="pre-step M incl armature. Nm rad/s2 kg*m2. residual=solved minus requested (M*a-RHS). 6 significant digits")
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"rows":[')
    for i,r in enumerate(rows):
        print(("," if i else "")+json.dumps(c.compact(r),separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(a.warnings.append)
    try:
        main()
    finally:
        a.action,a.mj = c.action,mj
        mj.set_mju_user_warning(None)
