"""Compare held-out signed distances against the independent external shape query."""
from pathlib import Path
from oracle import check,mj
import json,gzip
p=Path(__file__).parent
def get(name):
 f=p/(name+'.json')
 if f.exists():return json.loads(f.read_text())
 return json.load(gzip.open(str(f)+'.gz'))
def probes(label):
 if label=='sweep':
  for r in get('fresh-air'):
   for field in ('start','end','best','firstSample'):
    a=r['ref'][field]
    if a:yield a
   for g in r['results']['unified']['groups']:yield from g['loads']
 if label=='surface':
  for r in get('fresh-signals-raw'):
   if r['name']=='unified':yield r['ref'];yield r['after']
 if label=='opposed':
  for k in ['fresh-p1-pressure-raw','fresh-p2-pressure-raw']:
   for r in get(k):
    if r['name']!='unified' or r['type']=='pinch':continue
    for g in r['groups']:yield from g['loads']
 if label=='prior':
  for r in get('returns'):
   yield r['atApplied']
   if r['continuation']['firstSample']:yield r['continuation']['firstSample']
results={}
for label in ['sweep','surface','opposed','prior']:
 vals=[]
 for a in probes(label):
  for reverse in (False,True):vals.append(abs(check(a['d'],a['z'],reverse)-a['gap']))
 results[label]=dict(n=len(vals),maxError=max(vals),over=sum(v>1e-10 for v in vals))
 print(label,results[label])
(p/'held-oracle.json').write_text(json.dumps(dict(version=mj.__version__,groups=results),indent=2)+'\n')
assert not any(r['over']for r in results.values())
