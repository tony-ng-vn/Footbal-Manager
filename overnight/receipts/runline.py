from pathlib import Path
from statistics import median
from collections import Counter
from math import sqrt,hypot,isfinite
import json
D=Path(__file__).resolve().parent
labels=('with','against','across','slow')
def dot(a,b):
    return (a*b.conjugate()).real
def category(v,d):
    if abs(v)<1:return 'slow'
    return 'with' if dot(v,d)>=sqrt(.75)*abs(v) else 'against' if dot(v,d)<=-sqrt(.75)*abs(v) else 'across'
def measure(a,b,prev,release,early,late):
    assert all(isfinite(abs(z)) for z in (a,b,prev,release,early,late))
    assert abs(b-a)>1e-5
    unit=(b-a)/abs(b-a)
    before=(release-prev)/.4;decision=(late-early)/.4
    lead=dot(b-release,unit)
    return dict(length=abs(b-a),lead=lead,wide=abs(((b-release)*unit.conjugate()).imag),
        initial=abs(before),inward=dot(before,unit),later=abs(decision),outward=dot(decision,unit),
        start=category(before,unit),end=category(decision,unit))
def summarize(rs):
    def change(start=None):
        z=[r for r in rs if start==None or r['start']==start]
        return {lab:sum(1 for r in z if r['end']==lab) for lab in labels}
    def line(predicate):
        return sum(1 for r in rs if predicate(r))
    m={s:change(s) for s in labels}
    assert len(rs)==sum(sum(q.values()) for q in m.values())
    return dict(count=len(rs),starts={s:sum(q.values()) for s,q in m.items()},changes=m,ends=change(),
        gain1=line(lambda r:r['lead']>=1),gain2=line(lambda r:r['lead']>=2),
        back1=line(lambda r:r['lead']<=-1),back2=line(lambda r:r['lead']<=-2),
        ranWithGain=line(lambda r:r['start']=='with' and r['lead']>=1),
        ranWithReturn=line(lambda r:r['start']=='with' and r['lead']<=-1),
        median={k:round(median(r[k] for r in rs),5) for k in ('lead','wide','initial','inward','later','outward')} if rs else {})
def compare(rs):
    return dict(all=summarize(rs),short=summarize([r for r in rs if 8<=r['length']<=16]),
                openings=summarize([r for r in rs if r['time']<=300]))
def show(label,c):
    a=c['all']
    print(label,a['count'],a['starts'],'to',a['ends'],'lead',a['gain1'],a['back1'],'with lead and with return',a['ranWithGain'],a['ranWithReturn'])
def save(key,body):
    with (D/f'run-{key}.json').open('x') as f:json.dump(body,f,indent=1,allow_nan=False)
    show(key,body['event'])
