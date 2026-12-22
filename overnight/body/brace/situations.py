from pathlib import Path
import json,sys
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import outcome,LANES
def read(path):return json.loads(path.read_text())['rows']
def compact(g):
    s=g.get('score',{})
    return (s.get('status','no'),g['settled_ms'],g['fall_ms'],round(g['slip_mm'],1),s.get('heading_deg'))
for r in read(out.parent/'next-touch'/'final.json'):
    p=r['passive']
    if p['settled_ms'] is not None:
        print('prior',r['case'], p['settled_ms'],round(p['slip_mm'],1),len(p['episodes']),p['episodes'][0]['start'])
for group in sys.argv[1:]:
    print(group)
    for i,r in enumerate(read(out/(group+'.json'))):
        p=r['paths']['passive']
        c=r['case']
        a=r['sensor']['plans']['transfer']
        plans=[outcome(r,'transfer',l) for l in LANES]
        if group=='final' and not (any(g['score']['directed'] or g['fall_ms'] or g['settled_ms'] for g in plans) or len(a['checks'])>1 or i in [0,2,4,6]):continue
        print(i,c['seed'],c['lateral'],c['target'][0],a['checks'],'passive',compact(p), *[compact(g) for g in plans])
