from pathlib import Path
from math import dist
import json
folder=Path(__file__).parent
def read(id):
 return [json.loads(r) for r in (folder/(id+'.jsonl')).read_text().splitlines()]
a,b=[read('callers-'+k) for k in ['before','after']]
assert len(a)==len(b)==143
shots=[]
for row,other in zip(a[:12],b[:12]):
 assert all(row[k]==other[k] for k in ['surface','preset','launch','caller'])
 shots.append(dict(surface=row['surface'],preset=row['preset'],before=row['range'],after=other['range'],
  changed=row['trajectory']!=other['trajectory'],end=[row['end'],other['end']],last=[row['last'],other['last']],
  bouncesSame=row['bounces']==other['bounces'],peakSame=row['peak']==other['peak']))
bodies=[]
for row,other in zip(a[12:15],b[12:15]):
 assert all(row[k]==other[k] for k in ['caller','x','body','touch'])
 assert row['touch'] or row==other
 bodies.append(dict(x=row['x'],touch=row['touch'],firstChangedStep=next((i+1 for i,(r,s) in enumerate(zip(row['sequence'],other['sequence'])) if r!=s),None),
  positionDelta=dist(row['final'].values(),other['final'].values())))
a,b=a[15:],b[15:]
assert len(a)==len(b)==128
assert all(all(r[k]==s[k] for k in ['seed','run','long','tick','nearDefends']) for r,s in zip(a,b))
queries={}
for law in ['before','after']:
 for r in read('race-'+law): queries[(law,r['source'],r['seed'])]=r['query']
assert len(queries)==512
space={'observationsChanged':sum(r['seen']!=s['seen'] for r,s in zip(a,b)),
 'changedActualLabels':[(r['seed'],r['y'],s['y']) for r,s in zip(a,b) if r['y']!=s['y']],
 'timeChanged':sum(r['time']!=s['time'] for r,s in zip(a,b))}
for key,law,world in [('observationOnly','before','after'),('forecastOnly','after','before'),('both','after','after')]:
 pairs=[(r['seed'],r['query'],queries[law,world,r['seed']]) for r in a]
 space[key]={'changedQuery':sum(r!=s for _,r,s in pairs)}
 for k in ['still','coast','reach']:
  space[key][k]=dict(firstChanges=sum(r[k]['first']!=s[k]['first'] for _,r,s in pairs),
    farFirstChanges=sum(r[k]['farFirst']!=s[k]['farFirst'] for _,r,s in pairs),
    winners=[(seed,r[k]['winner'],s[k]['winner']) for seed,r,s in pairs if r[k]['winner']!=s[k]['winner']])
print(json.dumps({'shots':shots,'bodies':bodies,'space':space},indent=2))
