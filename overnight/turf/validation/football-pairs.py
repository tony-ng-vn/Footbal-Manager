from pathlib import Path
from math import dist
import sys,json
p=Path(__file__).parent
def read(arm):return [json.loads(r) for r in (p/('football-'+arm+'.jsonl')).read_text().splitlines()]
def identity(events):return [e[:-1] for e in events]
def first_difference(a,b):
 idx=next((i for i,(e,f) in enumerate(zip(a,b)) if e[:-1]!=f[:-1]),min(len(a),len(b)))
 return None if idx==len(a)==len(b) else [idx,a[idx] if idx<len(a) else None,b[idx] if idx<len(b) else None]
a,b=read('before'),read('after')
assert len(a)==len(b)==12
records=[]
for old,new in zip(a,b):
 key={k:old.get(k) for k in ('seed','players','homeDirection','RADIUS','TICK_HZ')}
 assert all(new.get(k)==v for k,v in key.items())
 assert len(old['ball'])==len(new['ball'])==301
 delta=[dist(x,y) for x,y in zip(old['ball'],new['ball'])]
 index=next((i for i,d in enumerate(delta) if d>old['RADIUS']),None)
 controls=[i for i,(x,y) in enumerate(zip(old['control'],new['control'])) if x!=y]
 first=first_difference(old['events'],new['events'])
 strikes=[identity([e for e in r['events'] if e[0]=='strike']) for r in [old,new]]
 records.append(dict(**key,peakMetres=max(delta),peakTick=delta.index(max(delta)),endMetres=delta[-1],
  aboveRadiusAtTick=index,firstIdentityChange=first,changedStrikes=strikes[0]!=strikes[1],
  controlTicksChanged=len(controls),controlAtEnd=[old['control'][-1],new['control'][-1]],score=[old['score'],new['score']]))
 print(key['seed'],key['players'],key['homeDirection'],'max %.6g final %.6g'%(max(delta),delta[-1]),'first >R tick',index,'event changed',first is not None,'strike list changed',strikes[0]!=strikes[1],'control ticks',len(controls),'score',old['score'],new['score'])
for group in [records[:6],records[6:],records]:
 print(len(group),'cases. Over radius, identities, strike lists, sampled controls, changed final scores',sum(r['aboveRadiusAtTick']!=None for r in group),sum(r['firstIdentityChange']!=None for r in group),sum(r['changedStrikes'] for r in group),sum(bool(r['controlTicksChanged']) for r in group),sum(r['score'][0]!=r['score'][1] for r in group))
(p/'football-pairs.json').write_text(json.dumps(records,indent=2)+'\n')
