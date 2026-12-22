import sys,json,math,collections
from pathlib import Path
here=Path(__file__).resolve().parent
for tag in sys.argv[1:]:
 traces=json.loads((here/('focus-'+tag+'.json')).read_text())
 seen=collections.Counter()
 for name,cases in traces.items():
  speeds=[t['a'].get('v') for t in cases if not t['a'].get('fault')]
  for trial in cases[:2]:
   obs=trial['ob']
   gaps=[p['gap'] for e in obs['loads'] for p in e.get('path',[]) if p['jn']>0]
   if gaps:
    seen['points']+=len(gaps);seen['gt0']+=sum(g>0 for g in gaps);seen['gt1e-12']+=sum(g>1e-12 for g in gaps)
    if max(gaps)>1e-12: print('path gap',name,trial['n'],max(gaps))
   if trial['n']==1:
    times=[t['t'] for t in obs['events']]
    if len(times)>1 and min(b-a for a,b in zip(times,times[1:]))<1e-11:
     print('fs',name,'min',min(b-a for a,b in zip(times,times[1:]))*1e15)
  if speeds and max(speeds)-min(speeds)>1e-4: print('dvx',name,max(speeds)-min(speeds))
 print(tag,seen)
 if not (here/('path-'+tag+'.json')).exists():continue
 for t in json.loads((here/('path-'+tag+'.json')).read_text()):
  ob=t['obs'];a=ob['a']
  print(t['n'],a.get('fault'),a.get('b',{}).get('velocity',{}).get('x'),[(x['h'],[(p['j'],p['gap'],p['jn'],p['w']) for p in x.get('path',[])][-1:]) for x in ob['loads'][:2]])
