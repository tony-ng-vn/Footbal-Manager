"""Read local before-and-after material observations without rescoring."""
from pathlib import Path
import math,json
S=Path(__file__).parent
cases=json.loads((S/'limits.json').read_text())
d=next(c for c in cases if c['summary']['name']=='9881544-Left-active')
a=d['at']
print('instant',a)
for q in d['samples']:
 l=q['before'];r=q['after']
 print(q['k'],'dt us',q['dtUs'],'vertical um',*[round(1e6*(p['ankle'][2]-a['ankle'][2]),3) for p in (l,r)],'xy residual um',*[round(1e6*math.dist(p['ankle'][:2],p['fittedAnkle'][:2]),4) for p in (l,r)],'toe delta um',*[round(1e6*math.dist(p['toe'],a['toe']),4) for p in (l,r)],'sides',*[round(u,5) for u in q['left']],*[round(u,5) for u in q['right']])
 print('track step',l['actions'],r['actions'])
