"""Contrast each immediate impulse with the next saved observation. Never step physics."""
import gzip, json, math, os
from pathlib import Path
d,e=Path(os.environ['D']),Path(os.environ['E'])
rows=json.loads((d/'evidence/measurements.json').read_text())['trials']
names={v['archive']:k for k,v in rows.items()}
def triple(p):
    return [p['x'],p['y'],p['z']]
def gap(p,b):
    x,y,z=triple(b['position'])
    return 1000*(math.dist(triple(p),[x,y,z+.11])-.165)
results={}
for arch in ['held-out','clips']:
    with gzip.open(e/'replay'/(arch+'.jsonl.gz')) as stream:
        for raw in stream:
            c=json.loads(raw)
            if c['name'] not in names: continue
            key=names[c['name']]
            assert c['credibleUntil']==c['duration']==2 and not c['invalid'] and not c['stop']
            results[key]=[]
            for i,h in enumerate(c['hits']):
                k=h['k']
                event=rows[key]['contacts'][i]
                follow=c['frames'][k+1]
                p=next(p for p in follow['poses'] if p['id']==h['player'])
                b=p['boots'][int(h['side']=='Right')]
                marker=b[h['part']]
                assert marker==h['end']
                before=h['incident']['velocity']
                after=h['outgoing']['velocity']
                v=follow['ball']['velocity']
                gapmm=gap(marker,follow['ball'])
                assert event['separatingMps']>0 and gapmm>0
                results[key].append(dict(id=h['player'],foot=h['side'],contact=h['time'],
                    ballBottomAtHitM=h['incident']['position']['z'],arrivalMps=triple(before),
                    releaseMps=triple(after),nextTime=(k+1)/120,nextMps=triple(v),
                    nextBallBottomM=follow['ball']['position']['z'],nextMarkerGapMm=gapmm))
assert len(results)==8 and sum(map(len,results.values()))==10
print(json.dumps(results,indent=2))
