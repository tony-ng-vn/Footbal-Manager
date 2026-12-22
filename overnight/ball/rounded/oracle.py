"""Offline point-to-surface check. No MuJoCo dynamics participate in a game."""
import json, sys, math, pathlib
import mujoco as mj
import numpy as np
p=pathlib.Path(__file__).parent
model=mj.MjModel.from_xml_string("""<mujoco><worldbody>
<geom type="cylinder" pos="0 0 .06" size=".1 .06"/>
<body pos="0 0 1"><freejoint/><geom type="sphere" size=".11"/></body>
</worldbody></mujoco>""")
d=mj.MjData(model)
pair=np.zeros(6)
def check(x,z,reverse):
    d.qpos[0]=x;d.qpos[2]=z+.11
    mj.mj_forward(model,d)
    i,j=(1,0) if reverse else (0,1)
    return float(mj.mj_geomDistance(model,d,i,j,100.,pair))
def points(r):
    for seg in r['segments']:
        for s in seg['sweeps']:
            for k in ('start','best','end'):
                yield s[k]
    for g in r['groups']:
        yield from g['loads']
    for s in r['steps']:
        yield from s['gaps']
    for s in r['unobstructed']:
        yield s['best']
        if s['firstSample']:yield s['firstSample']
for name in sys.argv[1:]:
    results=[]
    for r in json.loads((p/(name+'-paths.json')).read_text()):
       gaps=[]
       for a in points(r):
          for rev in (False,True):
             gaps.append(abs(check(a['d'],a['z'],rev)-a['gap']))
       results.append({'model':r['model'],'case':r['c']['k'],'points':len(gaps),'worst':max(gaps)})
    out={'version':mj.__version__,'matches':results}
    (p/(name+'-oracle.json')).write_text(json.dumps(out,indent=2)+'\n')
    print(name,mj.__version__,sum(v['points'] for v in results),max(v['worst'] for v in results))
    assert all(v['worst']<1e-10 for v in results)
