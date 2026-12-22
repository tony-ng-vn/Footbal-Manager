from pathlib import Path
import json,sys,hashlib
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import LANES,outcome
from log import read,append
from settling import NAMES,EXTRA
report=read('settle.json')
data=report['stats']
rows=report['rows']
for i,r in enumerate(rows):
    p=r['paths']['passive']
    first=next(iter(p['episodes']),dict(start=0,stop=0))
    print(i,r['case']['seed'],r['case']['angle'],'settle',p['settled_ms'],'stable',p['stable_plant'],'first duration',(first['stop']-first['start'])*2,'checks',*[r['sensor']['plans'][n]['checks'] for n in ['transfer','late','late_support']])
    print(*[(n,[ (g['settled_ms'],g['score']['status'],g['fall_ms']) for g in [outcome(r,n,l) for l in LANES]]) for n in ['always','transfer','late','late_support']])
    for n in [*NAMES,*EXTRA]:
        for l in LANES:
            g=outcome(r,n,l)
            if g['command'] and g['first_release'] and (len(g['episodes'])==1 or g['episodes'][1]['start']>g['command']['start']):
                free=2*(g['command']['start']-g['episodes'][0]['stop'])
                if n in EXTRA:assert free>=202
                else:assert free<=138
            if g['score']['supported']: assert g['stable_plant']
for label,rs in [('out',rows[::2]),('in',rows[1::2])]:
    print(label,'passive settled',sum(r['paths']['passive']['settled_ms'] is not None for r in rs))
for n,s in data.items():
    print(n,*[(s[l]['comparisons']['never']['settled'],s[l]['comparisons']['never']['added_saved_falls']) for l in LANES])
