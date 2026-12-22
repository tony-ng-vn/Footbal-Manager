from collections import Counter
from statistics import median
from runline import D,json
import gzip,hashlib,math
count=Counter();decisions=[];samples=[];logs=[];maximum=0
for seed in [83167,2201,2202,2203,2204,2205]:
    sess=json.loads((D/f'run-sim{seed}.json').read_text())
    raw=gzip.open(D/f'room-{seed}.json.gz','rb').read()
    s=json.loads(raw)
    assert s['digest']==json.loads((D/f'arrival-sim{seed}.json').read_text())['audit']['match']['prefix']
    maximum=max(maximum,s['maxError'])
    selected={}
    for q in s['records']:
        arm=q['arm']
        decisions.append(q)
        count[arm+' '+q['type']]+=1
        if arm=='room' and q['type']=='regular':
            assert math.isclose(-.11-.75*q['clock']**2,q['along'],abs_tol=1e-8)
        if q['hit']!=None:selected.setdefault(q['hit'],[]).append(q)
    for r in sess['summary']:
        rec=selected.get(r['time'],[])
        assert all(q['id']==r['actor'] and r['g']<q['tick']<=r['e'] for q in rec)
        ordered=[q['arm'] for q in rec]
        types=set(ordered)
        samples.append(dict(seed=seed,actor=r['actor'],time=r['time'],arms='+'.join(sorted(types)) or 'neither',
               take=r['same'],ordered=ordered,back=r['hitLead']<=-1,room=ordered.count('room'),following=r['start']=='with',
               reset=sum(q['arm']=='room' and q['type']=='regular' for q in rec)))
        if seed==83167 and r['g']==872:
            logs=[{k:q[k] for k in ('tick','age','arm','type','along','clock','speed','personalAlong')} for q in rec]
def breakouts(ls):
    return dict(n=len(ls),arms=dict(Counter(z['arms'] for z in ls)),
            any_room=sum(z['room']>0 for z in ls),repeated=sum(z['reset']>=2 for z in ls),
            firstRace=sum(bool(z['ordered']) and z['ordered'][0]=='race' for z in ls),
            lastRace=sum(bool(z['ordered']) and z['ordered'][-1]=='race' for z in ls),
            towards=sum(z['back'] for z in ls))
def stats(z):
    a=[r for r in decisions if r['arm']==z]
    return dict(n=len(a),regular=sum(r['type']=='regular' for r in a),back=sum(r['along']<0 for r in a),
                one=sum(r['along']<=-1 for r in a),atLeast2=sum(r['along']<=-2 for r in a),
                median=median(r['along'] for r in a))
out=dict(maxError=maximum,n=len(decisions),byType=count,room=stats('room'),race=stats('race'),plus=breakouts(samples),
  named=breakouts([z for z in samples if z['take']]),followed=breakouts([z for z in samples if z['take'] and z['following']]),
  roomOnly=breakouts([z for z in samples if z['arms']=='room']),raceOnly=breakouts([z for z in samples if z['arms']=='race']),
  mixed=breakouts([z for z in samples if '+'in z['arms']]),firstFollow=logs)
assert len(samples)==230
with (D/'room-proof.json').open('x') as f:json.dump(out,f,indent=1)
print(out['byType'],out['room'],out['race'],out['plus'],out['followed'])
print(out['roomOnly']['towards'],out['raceOnly']['towards'],out['mixed']['towards'])
