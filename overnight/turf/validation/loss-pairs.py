import json
from pathlib import Path
here=Path(__file__).parent
def read(which):
 records=[json.loads(r) for r in (here/('loss-'+which+'.jsonl')).read_text().splitlines()]
 assert len(records)==8
 return records
old,new=read('before'),read('after')
for i,(a,b) in enumerate(zip(old,new)):
 assert all(a[k]==b[k] for k in ['seed','mirror','wait','shift','first','input'])
 print(a['mirror'],a['wait'],a['shift'],a['control'],'->',b['control'],'final ticks',a['endTick'],b['endTick'])
 if i==0:
  for k in ['ball','players','intents']:
   print('first changed',k,next((x['tick'] for x,y in zip(a['history'],b['history']) if x[k]!=y[k]),None))
  for arm in [a,b]:
   print('logged touches',len(arm['touches']))
   for t in arm['touches'][:12]:
    print(t['player'],t['action'],'%.9f'%t['time'], 'tick', t['tick'],'substep',t['substep'],'fraction %.7f'%t['fraction'],'speed %.7f -> %.7f'%(t['before'],t['after']))
for version in [old,new]:
 assert all(version[i]['control']==version[i+4]['control'] for i in range(4))
