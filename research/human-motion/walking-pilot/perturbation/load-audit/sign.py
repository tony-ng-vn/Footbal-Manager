"""Read-only sign check. Run from checkout root."""
import json
from pathlib import Path
import numpy as np
import audit as a

base = Path(__file__).resolve().parent
assert a.q.sha(base/"audit.py")=="77c5fa47262a60601d81375ef7b5e3e3365085c7c2f64fa6f358c8ae8fbc5fd5"
assert a.q.sha(base/"results.json")=="0172ad08d2a596ac8de379ee088d6d04666de218b5805ee67c33d2a658d7208b"
mj,original = a.mj,a.action
log = []
eps = 1e-6

def observe(m,d,gait,prev,on):
    assert not on
    out = original(m,d,gait,prev,on)
    f = gait.gi_frame.f_locals["gait"].gi_frame.f_locals
    w,J,R = f["w"],f["J"],f["wrench"]
    if not log:
        assert m.jnt_type[0]==mj.mjtJoint.mjJNT_FREE and m.opt.gravity[2]<0
        for side,b in zip(a.p.sides,f["feet"]):
            assert m.body(side+"_foot").id==b
            for axis in ("pitch","roll"):
                j = m.joint(side+"_ankle_"+axis).id
                assert m.jnt_bodyid[j]==b and not m.jnt_pos[j].any()
    assert np.array_equal(J[21:24,:3],np.eye(3)) and np.array_equal(J[27:30,:3],np.eye(3))
    assert not d.xfrc_applied.any() and not d.qfrc_applied.any()
    demand = np.empty(m.nv)
    mj.mj_mulM(m,d,demand,f["dd"])
    demand += d.qfrc_bias-d.qfrc_passive
    v = f["B"].T@R
    split = J[21:27].T@(w*R)+J[27:].T@((1-w)*R)
    z = sum(out[0])
    err = abs(v[:6]-demand[:6])
    delta = max(abs(v-split))
    scale = max(1.,max(abs(demand[:6])),max(abs(v)))
    rel = max(max(err),delta,abs(z-demand[2]))/scale
    assert rel<1e-10 and -1e-12<=w<=1+1e-12
    log.append([len(log),w,1-w,*out[0],z,demand[2],0.,0.,
                abs(z-demand[2]),*err,delta,rel])
    return out

class Reader:
    def __getattr__(self,name):
        return getattr(mj,name)
    def mj_step2(self,m,d):
        mj.mj_step2(m,d)
        if not a.warnings:
            for c in d.contact:
                if c.efc_address>=0 and 0 in c.geom:
                    for i,b in enumerate(a.p.sides):
                        if sum(c.geom)==m.geom(b+"_sole").id:
                            log[-1][7+i] += d.efc_force[c.efc_address]

def stats(x):
    if not len(x):
        return []
    k = np.flatnonzero(x[:,5]<-eps)
    return [len(x),len(k),int(x[k[0],0]) if len(k) else None,
            round(float(min(x[:,5])),5),*map(int,(x[:,3:5]<-eps).sum(0))]

def check(row):
    at,lead,u,old,_ = row
    log.clear()
    r = a.s.tidy(a.run((at,lead,u),0,[]))
    assert r==old
    x = np.array(log[:r[1]+1])
    cut = r[4] or len(x)
    picks = {at,1643 if lead else 1740}
    total = stats(x)
    if total[1]:
        picks.update([total[2]-1,total[2]])
    samples = [a.s.tidy(list(x[j,:9])) for j in sorted(picks) if 0<=j<len(x)]
    windows = [stats(y) for y in (x[:at],x[at:at+50],x[at+50:cut],x[cut:])] if u else []
    return [at,lead,u,r[0],r[4],total,windows,samples],x[:,9:].max(0)

def main():
    rows = json.loads((base/"results.json").read_text())["pairs"]
    assert len(rows)==8
    a.action,a.mj = observe,Reader()
    mj.set_mju_user_warning(a.warnings.append)
    try:
        data,errors = zip(*(check(row) for row in rows))
    finally:
        a.action,a.mj = original,mj
        mj.set_mju_user_warning(None)
    schema = dict(pair="tick lead0Left Ns status jump all windows samples. zero tick label only",
        windows="pre first50 laterPreJump fromJump. [] empty. 2ms. invalid excluded",
        stats="n netBelow firstTick minNet leftBelow rightBelow. below -1e-6 N",
        sample="tick wL wR FzL FzR sum demandZ solvedFnL solvedFnR. N world up",
        errors="max abs sumZ root6 split33 scaled",maxima=list(np.max(errors,axis=0)))
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"rows":[')
    for i,r in enumerate(data):
        print(("," if i else "")+json.dumps(r,separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    main()
