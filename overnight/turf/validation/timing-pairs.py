import json
from pathlib import Path
p=Path(__file__).parent
def read(name):
 rows=[json.loads(r) for r in (p/('timing-'+name+'.jsonl')).read_text().splitlines()]
 assert len(rows)==128 and [r['seed'] for r in rows]==list(range(9860064,9860192))
 return rows
pairs=list(zip(read('before'),read('after')))
for a,b in pairs:
 assert all(a[k]==b[k] for k in ['seed','challenge','run','sights','kicks','waits'])
 assert a['waits']==list(range(0,21,2))+[None]
fields=['received','clean','intercepted','retained','loose']
for group in [False,True]:
 rows=[(a,b) for a,b in pairs if a['challenge']==group]
 stats={}
 for k in fields:
  flips=[{'seed':a['seed'],'wait':w,'run':a['run'],'from':int(a[k][i]),'to':int(b[k][i])}
    for a,b in rows for i,w in enumerate(a['waits']) if a[k][i]!=b[k][i]]
  stats[k]={'before':sum(a[k][0:11].count('1') for a,b in rows),'after':sum(b[k][0:11].count('1') for a,b in rows),
    'uniqueOpenings':len({f['seed'] for f in flips}), 'gained':sum(f['to'] for f in flips if f['wait']!=None),
    'lost':sum(f['from'] for f in flips if f['wait']!=None),'expiredChanges':sum(f['wait']==None for f in flips),'flips':flips}
 print(json.dumps({'longUnfamiliar':group,'pairs':len(rows)*11,'expired':len(rows),**stats}))
