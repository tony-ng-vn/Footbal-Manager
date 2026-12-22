import json,math
from pathlib import Path
def read(arm):return [json.loads(r) for r in (Path(__file__).parent/('body-'+arm+'.jsonl')).read_text().splitlines()]
a,b=read('before'),read('after')
assert len(a)==len(b)==3
for r,s in zip(a,b):
 assert all(r.get(k)==s.get(k) for k in ['x','touch','body','transitions'])
 assert len(r['samples'])==len(s['samples'])==600
 first=next((i+1 for i,(x,y) in enumerate(zip(r['samples'],s['samples'])) if x!=y),None)
 print(r['x'],r['transitions'],'first changed step',first,'5s offset m',math.dist(r['final'].values(),s['final'].values()))
 if r.get('touch'): assert first==r['transitions'][-1]['step'] and r['transitions'][-1]['ground']
 else: assert r==s
