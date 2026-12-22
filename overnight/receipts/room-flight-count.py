from runline import D,json
from statistics import median
from collections import Counter
rows=[];checks=[];n=0
for seed in [83167,2201,2202,2203,2204,2205]:
    a=json.loads((D/f'room-flight-{seed}.json').read_text())
    b=json.loads((D/f'run-sim{seed}.json').read_text())['summary']
    assert a['summary']['count']==len(a['data'])==len(b)
    for w,t in zip(a['data'],b):
        assert w['actor']==t['actor'] and w['time']==t['time'] and abs(w['lead']-t['hitLead'])<1e-7
        assert w['expected']==t['same'] and w['replayed'] is not None
        assert w['oneGap']<1e-4 and w['replayed']<1e-4
        n+=w['checks']
        if w['plane'] is not None:
            if w['lead']<-.1:assert w['plane']['time']>w['time']
            if w['lead']>.1:assert w['plane']['time']<w['time']
        w['seed']=seed
        rows.append(w)
def calc(vals):
    plane=[w['plane'] for w in vals if w['plane']!=None]
    after=sorted(q['wait'] for q in plane if q['wait']>=0)
    return dict(total=len(vals),early=len(plane)-len(after),later=len(after),noPlane=dict(Counter(w['stop'] for w in vals if w['plane'] is None)),
                more02=sum(x>.2 for x in after),more05=sum(x>.5 for x in after),medianLater=median(after) if after else None,
                within05=sum(abs(q['lateral'])<=.5 for q in plane),within061=sum(w['minDist']<=.61 for w in vals),within1=sum(w['minDist']<=1 for w in vals),
                medianSide=median(abs(q['lateral']) for q in plane) if plane else None,
                lateral2=sum(abs(q['lateral'])>2 for q in plane))
out=dict(count=len(rows),checks=n,dist=max(w['replayed'] for w in rows),exact=max(w['oneGap'] for w in rows),
         all=calc(rows),named=calc([w for w in rows if w['expected']]),back=calc([w for w in rows if w['lead']<=-1]),
         backNamed=calc([w for w in rows if w['lead']<=-1 and w['expected']]),
         stopped=[{k:w[k] for k in ('seed','release','actor','lead','minDist','stop','span')} for w in rows if not w['plane']])
assert len(rows)==230
with (D/'room-flight-count.json').open('x') as f:json.dump(out,f,indent=1)
print(n,out['dist'],out['exact'],out['all'],out['back'],out['stopped'][:1])
