"""Independent closing check of recorded limits, shoe intersections and totals."""
from pathlib import Path
from collections import Counter
from math import dist, fsum, sqrt
import gzip,json,hashlib,sys
D=Path(__file__).resolve().parent
P=D.parent/'contact'
def read(f):return json.load(gzip.open(f))
def floats(v):return [v[k] for k in 'xyz']
M=.43
R=.11
I=2/3*M*R*R
def K(b):return .5*fsum(m*v*v for k,m in [('velocity',M),('spin',I)] for v in floats(b[k]))
def mag(v):return sqrt(fsum(x*x for x in v))
def cross(u,v):return [u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3] for i in range(3)]
def evaluate():
 hist=read(P/'results/history.json.gz')['records']
 errors=Counter()
 counts=Counter()
 def measure(col,x):
    assert abs(x)<2e-9,(col,x,r['id'])
    errors[col]=max(errors[col],abs(x))
 for r in hist:
    assert not r['stop'],r['id']
    counts['records']+=1
    prev=-1
    for h in r['hits']:
        counts['hits']+=1
        assert h['time']>prev
        prev=h['time']
        measure('clock',(h['k']+h['fraction'])/120-h['time'])
        assert h['k']==6*h['tick']+h['substep']
        f=h['fraction']
        marker=[a+(b-a)*f for a,b in zip(floats(h['start']),floats(h['end']))]
        pos=floats(h['incident']['position'])
        pos[2]+=R
        measure('intersection',dist(marker,pos)-R-.055)
        nh=[(x-y)/(R+.055) for x,y in zip(pos,marker)]
        measure('normal',dist(nh,floats(h['normal'])))
    for e in r['events']:
        if e['fault']:
            counts['stopped']+=1
            continue
        counts['events']+=1
        a,b=e['incident'],e['outgoing']
        assert a['position']==b['position']
        measure('energy',K(b)-K(a)-e['ballGain'])
        measure('balance',K(b)-K(a)-e['motorWork']-e['work'])
        assert e['work']<1e-9
        J=[floats(c['totalImpulse']) for c in e['contacts']]
        tau=[cross(floats(c['arm']),u) for c,u in zip(e['contacts'],J)]
        for k,m,w in [('velocity',M,J),('spin',I,tau)]:
            dp=[m*(v-u) for v,u in zip(floats(b[k]),floats(a[k]))]
            measure(k,dist(dp,[fsum(z) for z in zip(*w)]))
 challenge={}
 rescued=set()
 failures=Counter()
 for group,prefix in [('solo','results/timing-*.json.gz'),('pairs','results/encounter-*.json.gz'),('new','fresh/*.json.gz')]:
    c=Counter()
    for p in sorted(P.glob(prefix)):
        q=read(p)
        for row in q['rows']:
            c['cases']+=1
            for k,arm in row['arms'].items():
                c['arms']+=1
                a,b=arm['old'],arm['now']
                for name,entry in [('original',a),('proposed',b)]:
                    assert entry['clean']==(entry['invalid'] is None and entry['stop'] is None),(name,row['key'],entry['invalid'],entry['stop'])
                    c[name]+=int(entry['clean'])
                if a['clean'] and not b['clean']:c['lost']+=1
                if group=='new':
                    if not a['clean'] and b['clean']:rescued.add(row['key'])
                    if not b['clean']:failures[(b['stop'] or {}).get('reason','other')]+=1
                    if 'oblique' in p.name:
                        c['oblique']+=1
                        c['obliqueHit']+=int(bool(b['hits']))
    challenge[group]=dict(c)
 example={}
 for r in hist:
    if '9868816' in r['id'] and r['id'].endswith('active'):
        example[r['id']]=[(h['time'],h['player'],h['part'],h['k']) for h in r['hits']]
        assert len(example[r['id']])==2
        h0,h1=r['hits']
        assert h0['player']!=h1['player'] and h0['k']==h1['k'] and h1['time']>h0['time']
 assert len(example)==2
 out=dict(rows=counts,maxAbs=errors,tests=challenge,rescues=sorted(rescued),unresolved=failures,example=example)
 print(json.dumps(out,sort_keys=True))
 return out
if __name__=='__main__':
 r=evaluate()
 if sys.argv[1:]==['save']:
    with (D/'closing-contact.json').open('x') as out:json.dump(r,out,indent=2)
