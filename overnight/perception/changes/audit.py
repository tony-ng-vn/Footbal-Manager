import json,sys
from pathlib import Path
d=Path(__file__).parent
def read(n):return json.loads((d/(n+'.json')).read_text())
for r in read('causal-all')['gaps']:
 print(r['mode'],r['seed'],r['kick']['tick'],r['visible'],r['ticks'],r['edits'],[round(a,5) for a in r['residuals']])
seen=[]
def inspect(x,n):
 if type(x)==dict:
  if 'nextRole' in x and x.get('next') and x.get('stop') and x['next']['time']>=x['stop']['time']-1e-9: seen.append([n,x['next'],x['stop']])
  for item in x.values(): inspect(item,n)
 if type(x)==list:
  for item in x:inspect(item,n)
for n in ['first','late','channels','defer','closing','short-still','short-closing','normal-still','normal-closing','endpoint','endpoint-short','paired-dev','bounded']:
 inspect(read(n),n)
print('prior whistled play audit',len(seen),seen[:2])
for a in read('paired-dev')['anchors']['rows']:
 q=a['endpoint']
 print(a['seed'],a['k'],a['id'],q['used'],q['request'],q['changed']['first'],q['changed']['next'],q['forecastM'],q['targetM'])
