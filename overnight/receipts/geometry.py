"""Forensic geometry of two previously retained endpoints. This is not game response code."""
from pathlib import Path
from math import hypot, sin, cos, pi, sqrt
import json, hashlib
import mujoco
import numpy as np
p=Path(__file__).resolve().parent
source=p.parent/"ball/support/overlap-check.json"
R=.11
H=.12
B=.10
D=R+B
model=mujoco.MjModel.from_xml_string(f"""<mujoco>
<worldbody><geom type="cylinder" pos="0 0 {H/2}" size="{B} {H/2}"/>
<body pos="0 0 1"><freejoint/><geom type="sphere" size="{R}"/></body></worldbody></mujoco>""")
data=mujoco.MjData(model)
def exact(d,z):
 u=d-B
 v=abs(z+R-H/2)-H/2
 return hypot(max(u,0),max(v,0))+min(0,max(u,v))-R
def measure(d,z,yaw,reverse=False):
 data.qpos[:3]=(cos(yaw)*d,sin(yaw)*d,z+R)
 mujoco.mj_forward(model,data)
 a,b=(1,0) if reverse else (0,1)
 segment=np.zeros(6)
 return float(mujoco.mj_geomDistance(model,data,a,b,2.,segment))
def check(d,z):
 e=exact(d,z)
 probes=[measure(d,z,a,r) for a in (0,.5*pi,.91*pi) for r in (True,False)]
 error=max(abs(v-e) for v in probes)
 return dict(d=d,z=z,analytic=e,oracle=probes[1],maxError=error)
checks=[(D,0,0),(D,.005,0),(D+.03,0,.03),(D-.002,0,-.002),(.035,H,0),(.060,H+.005,.005),(.099,H-.009,-.009),(B+R/sqrt(2),H-R+R/sqrt(2),0)]
for d,z,gap in checks:
 assert abs(exact(d,z)-gap)<1e-10
pinned=[check(d,z) for d,z,e in checks]
grid=[check(d,z) for d in (0.02,.065,.10,.12,.15,.17,.18,.20,.21,.25) for z in (0,.009,.01,.015,.025,.05,.09,.115,.1199,.12,.1201,.16)]
cases=[]
for row in json.loads(source.read_text()):
 if row['model']!='chosen':continue
 for event in row['bad']:
  assert event['overlap']>0 and event['z']<=H
  d=D-event['overlap']
  rec=dict(input=row['setup'],step=event['step'],time=event['t'],reportedDepth=event['overlap'],**check(d,event['z']))
  cases.append(rec)
  print('input',row["setup"]["s"],'planar overlap mm',round(1000*event['overlap'],4),'3D signed gap mm',round(1000*rec['oracle'],5),'analytic',round(1000*rec['analytic'],5))
assert len(cases)==2
worst=max(pinned+cases+grid,key=lambda v:v['maxError'])
print('version',mujoco.__version__,'max error',worst)
assert worst['maxError']<1e-7
evidence=dict(mujoco=mujoco.__version__,source=hashlib.sha256(source.read_bytes()).hexdigest(),checks=pinned,
 failed_endpoints=cases,gridCount=len(grid),worst=worst,tests=(len(cases)+len(pinned)+len(grid))*6,
 flatFalsePositives=sum(r['z']<=H and r['d']<=D and r['analytic']>1e-7 for r in grid),
 flatFalseNegatives=sum((r['z']>H or r['d']>D) and r['analytic']<-1e-7 for r in grid))
out=p/'geometry.json'
if out.exists():assert json.loads(out.read_text())==evidence
else:out.write_text(json.dumps(evidence,indent=2)+'\n')
