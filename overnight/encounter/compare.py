import json,gzip,os
from pathlib import Path
e=Path(os.environ['E'])
a,b=(json.load(gzip.open(e/f'round{i}.json.gz')) for i in (15,16))
assert len(a)==len(b)==126
n=gain=loss=0
for l,r in zip(a,b):
 assert all(l[k]==r[k] for k in ('i','j','side','spec','changed'))
 for arm in ('stride','solo','aloneStride','active'):
  u,v=l[arm],r[arm]
  assert u['seq']==v['seq']
  assert len(u['events'])==len(v['events'])
  for x,y in zip(u['events'],v['events']):
   assert all(x[k]==y[k] for k in ('side','part','k','fraction','time','who','gapMm','foot','exit','entry'))
   n+=1
  gain+=int(v['clean'] and not u['clean'])
  loss+=int(u['clean'] and not v['clean'])
 if r['missed']:
  v=r['stride']
  assert not v['clean'] and v['chordFault']['reason']=='missed residual entry'
  assert v['invalid']['time']<=v['chordFault']['time']<v['events'][1]['time']
  assert v['events'][1]['fraction']==0
  print(r['side'],r['i'],r['j'],'first',v['events'][0]['time'],'refined',v['invalid']['time'],'chord',v['chordFault']['time'],'second',v['events'][1]['time'],'depth',v['events'][1]['gapMm'],'any deep',bool(v['firstDeep']),'B-only',r['aloneStride']['clean'],r['aloneStride']['seq'])
print('equal rows 126, control cells 504 (solo reused on each side), unchanged impulses',n,'clean gains',gain,'losses',loss)
