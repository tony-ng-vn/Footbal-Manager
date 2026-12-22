"""Run from repo root. Fixed swing-three start for all pairs."""
from pathlib import Path
import json,numpy as np
import check as c
a,mj = c.a,c.mj
root = Path(__file__).resolve().parent
assert a.q.sha(root/"check.py")=="4366059e4e1ce35d58d4c5d8c762e5aa48179d24669c86b1bdf692ec5845fa28"
assert a.q.sha(root/"results.json")=="57a36e8b553b43abea86a25ff5a74de341aba25788e6d515323ee58c394b278d"
src = json.loads((root/"results.json").read_text())
start = round((a.p.start+2*a.p.T)/a.p.dt)
assert start==1520

def witness(g):
    j,o,e,P,_,R,t,_,F,_,actual = g[:11]
    assert len(P)==1
    v = np.cross(e,np.subtract(P[0],o))
    h = v[:2]
    assert abs(v@F-actual)<1e-4
    def solve(z):
        x = h*((t-v[2]*z)/(h@h))
        assert abs(h@x+v[2]*z-t)<1e-8
        return [z,*x,c.norm(x),c.mu*z]
    return [j,t,actual,solve(R[2]),solve(F[2])]

class Trial(c.Trial):
    def action(self,m,d,gait,prev,on):
        return super().action(m,d,gait,prev,on and round(d.time/a.p.dt)>=start)
    def mj_step2(self,m,d):
        super().mj_step2(m,d)
        spec = mj.mjtState.mjSTATE_INTEGRATION
        x = np.empty(mj.mj_stateSize(m,spec))
        mj.mj_getState(m,d,x,spec)
        self.states.append(x.tobytes())

def compare(row):
    at,b,u,old,_ = row
    pre,arms,trials = [],[],[]
    for on in (0,1):
        t = Trial(b,u)
        t.states = []
        trials.append(t)
        a.mj,a.action = t,t.action
        r = a.s.tidy(a.run((at,b,u),on,pre))
        n = r[1]+1
        U = np.array(t.effort[:n])
        roots = t.root[:n]
        arm = [r,np.sqrt(np.mean(U**2)),abs(U).max(),max(roots),sum(x>1e-9 for x in roots)]
        if not on:
            assert c.tidy(arm)==old
        arms.append(arm)
    x,y = trials
    state = next((j+1 for j,(v,w) in enumerate(zip(x.states,y.states)) if v!=w),None)
    motor = None
    for j,(v,w) in enumerate(zip(x.effort,y.effort)):
        if np.any(v!=w):
            i = int(np.argmax(abs(v-w)))
            motor = [j,i,v[i],w[i]]
            break
    assert (state if not u or state and state<=at else None)==r[6]
    return [at,b,u,None if not u else r[6] is None,motor,state,*arms]

def main():
    w = [witness(g) for row,g in zip(src["pairs"],src["geometry"]) if abs(row[2])==15]
    rows = []
    for row in src["pairs"]:
        rows.append(compare(row))
        if len(rows) in (2,4) and any(r[-1][0][0]!="P" or r[-1][0][5] or
            (not r[2] and r[-1][0][10]) for r in rows):
            break
    s = dict(start=start,mu=c.mu,pair="tick lead Ns equalPre motor[tick id base projected] stateTick base projected. arms per check.py",
             witness="tick target actual requestedZ solvedZ. each [Fz FxMin FyMin norm muFz] SI")
    print(json.dumps(dict(schema=s,w=c.tidy(w)),separators=(",",":"))[:-1]+',"pairs":[')
    for i,r in enumerate(rows):
        print(("," if i else "")+json.dumps(c.tidy(r),separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    mj.set_mju_user_warning(a.warnings.append)
    try:
        main()
    finally:
        a.mj,a.action = mj,c.original
        mj.set_mju_user_warning(None)
