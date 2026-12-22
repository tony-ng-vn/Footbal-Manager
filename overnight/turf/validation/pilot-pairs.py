import json
from pathlib import Path
from collections import Counter
p=Path(__file__).parent
saved=Path('research/human-motion/boot-window/metrics.json').read_bytes()
def rows(arm):
 raw=(p/('pilot-'+arm+'.jsonl')).read_bytes().splitlines(keepends=True)
 print(arm,'published summary matches',raw[0]==saved)
 assert len(raw)==45
 return [json.loads(x) for x in raw[1:]]
a,b=rows('before'),rows('after')
for group in ['all','dev','validation','fresh','far','surprise']:
 stats=Counter()
 for i,(x,y) in enumerate(zip(a[:22],b[:22])):
  if group!='all' and x['group']!=group:continue
  assert x['group']==y['group'] and x['c']==y['c']
  for aa,bb in zip(x['pair'],y['pair']):
   stats['arms']+=1
   stats['exactChanged']+=aa!=bb
   stats['planChanged']+=aa['n']!=bb['n']
   stats['rescued']+=bb['ok'] and not aa['ok']
   stats['lost']+=aa['ok'] and not bb['ok']
   if aa['hit'] and bb['hit']:
    stats['contactTimeChanged']+=aa['hit']['tick']!=bb['hit']['tick']
   stats['touchStatusChanged']+=bool(aa['hit'])!=bool(bb['hit'])
  u,v=a[22+i],b[22+i]
  assert u['c']==v['c']==x['c'] and u['group']==v['group']==x['group']
  stats['waitChanged']+=u['wait']!=v['wait']
  stats['waitOutcomeChanged']+=u['wait']['ok']!=v['wait']['ok']
 print(group,dict(stats))
