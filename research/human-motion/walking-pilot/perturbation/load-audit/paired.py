"""Run from checkout root with the frozen load audit beside this file."""
from pathlib import Path
import json
import numpy as np
import audit as a

p,mj = a.p,a.mj
base = Path(__file__).resolve().parent
deps = {name:a.q.sha(base/name) for name in ("audit.py","results.json")}
assert deps["audit.py"]=="77c5fa47262a60601d81375ef7b5e3e3365085c7c2f64fa6f358c8ae8fbc5fd5"
assert deps["results.json"]=="0172ad08d2a596ac8de379ee088d6d04666de218b5805ee67c33d2a658d7208b"
for mod in (a.s,a.g,a.q,p,p.body):
    path = Path(mod.__file__)
    deps[path.name] = a.q.sha(path)
deps["player.xml"] = a.q.sha(Path("research/body/player.xml"))
start = round((p.start+2*p.T)/p.dt)
assert start==1520
original = a.action

def switched(m,d,gait,prev,on):
    return original(m,d,gait,prev,on and round(d.time/p.dt)>=start)

class Observe:
    def __init__(self):
        self.states = []
        self.motors = []
        self.marker = []
    def __getattr__(self,name):
        return getattr(mj,name)
    def mj_step2(self,m,d):
        j = len(self.motors)
        self.motors.append(d.ctrl.copy())
        if j==1643:
            self.marker.append(float(d.qvel[26]))
        mj.mj_step2(m,d)
        if j==1740:
            self.marker.append(float(d.qacc[32]))
        state = np.empty(mj.mj_stateSize(m,mj.mjtState.mjSTATE_INTEGRATION))
        mj.mj_getState(m,d,state,mj.mjtState.mjSTATE_INTEGRATION)
        self.states.append(state.tobytes())

def compare(row):
    at,lead,u,old,_ = row
    pair,obs,out = [],[],[]
    for on in (0,1):
        a.mj = o = Observe()
        obs.append(o)
        r = a.s.tidy(a.run((at,lead,u),on,pair))
        if not on:
            assert r==old
        equal = r[6] is None if u else None
        out.append([o.marker[1-lead],*r[:6],r[10],r[11],r[13],r[14],max(r[15:17]),r[-1]])
    x,y = obs
    state = next((j+1 for j,(b,c) in enumerate(zip(x.states,y.states)) if b!=c),None)
    motor = None
    for j,(b,c) in enumerate(zip(x.motors,y.motors)):
        if np.any(b!=c):
            i = int(np.argmax(abs(b-c)))
            motor = [j,i,b[i],c[i]]
            break
    if u:
        assert equal==(state is None or state>at)
    return a.s.tidy([at,lead,u,equal,motor,state,*out])

def main():
    rows = json.loads((base/"results.json").read_text())["pairs"]
    assert len(rows)==8
    a.action = switched
    mj.set_mju_user_warning(a.warnings.append)
    try:
        data = [compare(r) for r in rows]
    finally:
        a.action,a.mj = original,mj
        mj.set_mju_user_warning(None)
    schema = dict(start=start,dt=p.dt,sha256=deps,
        pair="tick lead0Left Ns equalThroughPrepush(null quiet) firstMotor[tick,indexLargestDelta,baseNm,gateNm] firstStateTick base gated",
        arm="marker status end minZ invalidTickZ jumpFirst jumps clips steps dx vx maxSlip auditCodes",
        marker="lead1 left pitch pre rad/s 1643. lead0 right pitch solved rad/s2 1740. SI. quiet scored from 1230")
    print('{"schema":'+json.dumps(schema,separators=(",",":"))+',"pairs":[')
    for i,r in enumerate(data):
        print(("," if i else "")+json.dumps(r,separators=(",",":"),allow_nan=False))
    print("]}")

if __name__=="__main__":
    main()
