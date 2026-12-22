"""Audit the moving-point diagnostic, including a directional witness."""
from pathlib import Path
from hashlib import sha256
from json import loads
from math import hypot,isclose
import sys
p=Path(__file__).resolve().parent
path=Path(sys.argv[1]) if len(sys.argv)>1 else p/'sole-scan-03.json'
b=path.read_bytes()
d=loads(b)
assert d['hz']==120
assert sha256((p.parent/'skinned/skinned.patch').read_bytes()).hexdigest()==loads((p/'skinned-source.json').read_bytes())['sha256']
assert sha256((p.parent/'feet/follow-through/traces.json.gz').read_bytes()).hexdigest()==d['recording']
print(path.name,len(b),sha256(b).hexdigest())
for k,r in d['records'].items():
 side=r['support']
 plant=r['replica']
 assert side!=k and plant['start']==75 and plant['end']==106
 for s in r['sweeps']:
  z=s['steps']; m=s['summary']; f=s['factor']
  assert len(z)==31*f and len(s['near'])==31*f+1
  assert s['common']==plant['common']==8 and isclose(s['bestMm'],plant['bestMm'],abs_tol=1e-6)
  for h,t in m.items():
   assert isclose(sum(x[h][0] for x in z),t['total'])
   assert sum(x[h][3]==0 for x in z)==t['missing']
   if h!='1':assert t['missing']==0 and t['total']>5
  for j,x in enumerate(z):
   assert x['end']==75+(j+1)/f
   assert x['Infinity'][3]==s['vertices']
   assert -1e-8<=x['Infinity'][0]<=x['10'][0]+1e-8<=x['5'][0]+2e-8<=x['3'][0]+3e-8
   a={v[0]:v[1:] for v in s['near'][j]}
   b={v[0]:v[1:] for v in s['near'][j+1]}
   common=set(a).intersection(b)
   assert len(common)>=s['common']
   for h in ['3','5','10','Infinity']:
    bound,dx,dz,_=x[h]
    assert 0<=bound and hypot(dx,dz)<=1.00000001
    for i in common:
     plane=dx*(b[i][0]-a[i][0])+dz*(b[i][2]-a[i][2])
     assert plane*1000>=bound-1e-8
  before=sum(x['3'][0] for x in z if x['end']<=92)
  impact=sum(x['3'][0] for x in z if 91<x['end']<=92)
  after=m['3']['total']-before
  print(side,120*f,*(round(w,4) for w in (impact,before,after,after/m['3']['total'],m['3']['total'],m['10']['total'],m['Infinity']['total'],m['3']['step'],1000*(m['3']['step']-r['step'])/120)))
