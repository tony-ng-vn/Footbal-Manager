"""Instrument the pinned pilot without editing it. Run from repo root."""
import sys,json,hashlib,time
from pathlib import Path
import numpy as np

p=Path("research/human-motion/receiving-pilot")
src=(p/"pilot.py").read_bytes()
assert hashlib.sha256(src).hexdigest()=="da4fda901c7d4f63b13ebb3f17ff8c123425045f517c31e672f5db79913e74d1"
old=json.loads((p/"metrics.json").read_text())
code=src.decode().split("dev = [")[0]
def add(key,s):
    global code
    assert code.count(key)==1
    code=code.replace(key,key+s)


add("x, y, _ = pos - d.geom(leg + \"_sole\").xpos","""
            obs.append((pos.copy(),vel.copy()))
        if v or replay:
            if replay:
                pos,vel=replay[i]
                x,y,_=pos-d.geom(leg+"_sole").xpos
            if start is None and i and vel[0]<-.1 and x>.245:
                start=i""")
add("target = m.qpos0[7:34].copy()","""
        if amp and start is not None:
            elapsed=(i-start)*dt
            release=0 if trigger is None else _smooth(((i-trigger)*dt-.20)/.35)
            shift=(1 if left else -1)*amp*_smooth(elapsed/.14)*(1-release)
            target[[16,22]]=shift
            target[[19,25]]=-shift""")
add("mj.mj_step2(m, d)","""
        load=[0.,0.]
        for j,c in enumerate(d.contact):
            if ground in c.geom:
                g=sum(c.geom)-ground
                if g in soles:
                    mj.mj_contactForce(m,d,j,force)
                    load[soles.index(g)]+=force[0]
        trace.append([*load,plant is None,d.qpos[1]*(1 if left else -1)])
        if hit is not None and i==hit+49:
            rebound=float(path@d.qvel[-6:-4])""")
code=code.replace("m = model if v else plain","""m = model if v else plain
    start=rebound=None
    ground=m.geom("ground").id
    soles=[m.geom(s+"_sole").id for s in ("left","right")]""")
code=code.replace("return dict(first","extra.extend([start,rebound])\n    return dict(first")
exec(code)
for j in (16,22,19,25):
    assert model.joint(j+1).name.endswith("_roll")

def trial(c,mode,a=0,tape=None):
    global amp,replay,trace,obs,extra
    amp,replay,trace,obs,extra=a,tape,[],[],[]
    r=run(*c,mode)
    return r,np.array(trace),obs,extra
def group(c,arms):
    h=min((x[0]["hit"] for x in arms if x[0]["hit"]!=None),default=750)
    q=min((x[0]["cue"] for x in arms if x[0]["cue"]!=None),default=h)
    side=int(c[2]=="L")
    rows=[]
    for r,t,_,(start,rev) in arms:
        loss=np.flatnonzero(t[:,2])
        i=r["hit"]
        def load(k):
            f=t[k-25:k,:2].mean(0)
            return [round(f[side]),round(1000*f[side]/sum(f)) if sum(f) else None]
        def mm(v):
            return None if v is None else round(1000*v)
        ns={k:mm(v) for k,v in r["Ns"].items()}
        rows.append([start if len(rows)==2 else None,r["cue"],i,r["first"],
            *map(mm,[r["point"],r["pre"],r["out"],rev,r["pelvis"],r["sole"]]),
            ns,r["bursts"],r["ticks"],int(r["usable"]),int(bool(r["cue"] and r["first"]==("left" if side else "right")+"_foot" and r["point"]>=.2)),*load(q),*load(h),
            mm(-t[q-1,3]),int(loss[0])-i if len(loss) and i!=None else None,
            r["air"],round(1e6*r["slip"]),mm(r["minZ"]),round(r["rms"],2)])
    return rows

def triple(c):
    return [trial(c,False),trial(c,True),trial(c,True,.04)]

def check(x):
    if isinstance(x,dict):
        return {k:check(v) for k,v in x.items()}
    return round(float(x),6) if isinstance(x,float) else x

clock=time.perf_counter()
cpu=time.process_time()
quiet=(0,0,"L")
for mode,a in [(False,0),(True,0),(True,.04)]:
    x=trial(quiet,mode,a)
    assert check(x[0])==old["quiet"] and x[3][0] is None
data=dict(cols="start cue hit first point pre out along pelvis sole Ns bursts ticks usable moved Nq Sq Nh Sh y loss air slip z rms",
          quiet=old["quiet"]["minZ"],dev=[],dry=[],fresh=[])
for row in old["dev"]:
    c=row[:3]
    arms=triple(c)
    assert [check(x[0]) for x in arms[:2]]==row[5:]
    data["dev"].append([c[0],*group(c,arms)])
    dry=[trial(quiet,True,a,arms[1][2]) for a in (0,.04)]
    assert all(x[0]["cue"] and not x[0]["fall"] for x in dry)
    data["dry"].append(group(c,[arms[0],*dry])[1:])
if "--dev" not in sys.argv:
    for v,a in [(2.8,9),(3.9,-14),(4.7,20),(5.3,-25)]:
        for side,s in [("L",1),("R",-1)]:
            c=(v,s*a,side)
            rows=group(c,triple(c))
            data["fresh"].append([*c,*rows])
print(json.dumps(data,separators=(",",":")).replace("],[","],\n["))
print(time.perf_counter()-clock,time.process_time()-cpu,file=sys.stderr)
