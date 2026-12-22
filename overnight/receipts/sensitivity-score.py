"""Audit pressure on a branch condition using recorded inputs as exact binary fractions."""
from pathlib import Path
from fractions import Fraction as Q
from collections import Counter
from statistics import median
import gzip, sys, json, math, hashlib
from retention import SEEDS,Tape
D=Path(__file__).resolve().parent
FRESH=list(range(9877000,9877012))
STEPS=[41e-9,-41e-9,1e-5,1e-3]
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def bound(c):
    # The unrounded identities are verified on the actual binary inputs,
    # not on a reconstruction of the decimals typed by a user.
    if not c or c.get('line') is None or c['role'] in ('invert','pivot','eight','false-nine'):return False
    if not (c['depth']==c['front'] and c['front']>0):return False
    vals=['depth','half','slide','forward','planLine','line','front']
    d,h,m,f,b,l,F=[Q(c[k]) for k in vals]
    R=l-1-m*f-b
    if not 0<R<=F*h:return False
    if c['rawX'] != c['depth']*c['half']+(c['slide']*c['forward']+c['planLine']):return False
    assert c['room']==max(0,c['line']-1-c['slide']*c['forward']-c['planLine'])
    assert c['excess']==c['x']-(c['line']-1)
    assert c['beyond']==(c['x']>c['line']-1)
    exact=d*h+m*f+b-d*max(0,h-R/F)
    assert exact==l-1
    return abs(c['excess'])<=1e-12
def check(w,t,u):
    assert u['dt']==t['dt']
    if 'targetCm' not in t:
        assert u.get('none')
        return {'why':'never'}
    gap=t['targetCm']
    assert u['id']==gap['who'] and u['tick']==w['nudge']['tick']+round(20*gap['s'])
    A,B=[u[k] for k in ['original','other']]
    a,b=A['aim'],B['aim']
    dist=math.hypot(*[a['target'][f]-b['target'][f] for f in 'xy'])
    assert abs(dist-u['gap'])<1e-10 and abs(dist-gap['delta'])<6e-8
    x,y=A.get('calculation'),B.get('calculation')
    isedge=(a['action']==b['action']=='support' and bound(x) and bound(y)
       and x['role']==y['role'] and x['sign']==y['sign'] and x['beyond']!=y['beyond'])
    e=dict(why='edge' if isedge else 'other',delta=dist,t=gap['s'],id=u['id'],
           tick=u['tick'],ball=gap['ball'],body=gap['body'],aa=a['action'],bb=b['action'])
    if isedge:
        e.update(res1=x['excess'],res2=y['excess'],role=x['role'],checkAfter=y['beyond'],sign=x['sign'],
                 reasons=[a['reason'],b['reason']])
    return e
def stats(rs):
    def time(k):
        xs=[r['t'][k]['s'] for r in rs if k in r['t']]
        return [len(xs),median(xs) if xs else None]
    lab=['targetCm','bodyCm','bodyM','ballCm','ballM','action']
    es=[r['mark'] for r in rs if r['mark']['why']=='edge']
    jump=[e['delta'] for e in es]
    val=lambda xs:[min(xs),median(xs),max(xs)] if xs else []
    return dict(n=len(rs),edge=len(es),jump=val(jump),residual=max((abs(e[k]) for e in es for k in ['res1','res2']),default=None),
        body=val([e['body'] for e in es]),ball=val([e['ball'] for e in es]),
        switchedOn=sum(e['checkAfter'] for e in es),roles=Counter(e['role'] for e in es),
        directions=Counter(e['sign'] for e in es),sameEnd=sum(r['t']['endSameAtSamples'] for r in rs),
        event=Counter(r['t']['event']['code'] for r in rs),times={k:time(k) for k in lab})
def challenge(m,setname,seeds,recorder='sensitivity',edge='edge-read'):
    codes=[sha((D/(s+'.mjs')).read_bytes()) for s in [recorder,edge]]
    rows=[]
    gaps=[]
    origins={}
    tape=Tape()
    for s in seeds:
        suffix=f'{setname}-{m}-{s}.json'
        p,q=[D/(a+'-'+suffix) for a in ('sensitivity','edge')]
        w=read(p)
        diag=read(q)
        assert [w['seed'],w['mode'],w['set']]==[s,m,setname]
        assert codes==[w['program'],diag['source']]
        if not w['complete']:
            gaps.append(s)
            continue
        stamp=w['nudge']
        assert stamp['gap']>1 and stamp['last']['kind']=='strike' and stamp['last']['action']=='pass'
        assert stamp['last']['time']<=stamp['at'] and stamp['at']==stamp['tick']/20
        assert w['frames']==stamp['tick']+241
        if s in SEEDS and setname in ('ref','turf'):
            if setname=='ref':events=tape.events(s,'base')
            else:
                b=D/'full'/'ground'/str(s)
                data=gzip.decompress((b/'events.json.gz').read_bytes())
                assert sha(data)==read(b/'summary.json')['eventHash']
                events=json.loads(data)
            prefix=[e for e in events if e['time']<=stamp['at']+12]
            assert prefix==w['events'],(s,w['events'][-1],prefix[-1])
            origins[s]=len(prefix)
        assert [r['dt'] for r in w['rows']]==STEPS and len(diag['bundle'])==4
        for t,u in zip(w['rows'],diag['bundle']):
            assert abs(t['applied']-abs(t['dt']))<1e-13 and t['digest']!=w['digest']
            rows.append(dict(s=s,t=t,mark=check(w,t,u)))
    return dict(mode=m,arm=setname,hashes=codes,originalMatches=origins,missing=gaps,
       groups=[stats([r for r in rows if r['t']['dt']==k]) for k in STEPS],
       small=stats([r for r in rows if abs(r['t']['dt'])<.001]),
       details=[dict(s=r['s'],dt=r['t']['dt'],m=r['mark']) for r in rows])
def main():
    studies=[challenge('base','ref',SEEDS),challenge('base','turf',SEEDS)]
    studies.extend(challenge(m,'ref',FRESH) for m in ['base','flip','swap'])
    for s in studies:
        print(s['arm'],s['mode'],len(s['originalMatches']),s['missing'])
        for dt,g in zip(STEPS,s['groups']):
            print(dt,g['n'],g['edge'],g['times']['bodyM'],g['times']['ballM'],g['event'])
    if sys.argv[1:]==['save']:
        with (D/'sensitivity-score.json').open('x') as out:json.dump(studies,out,indent=1)
if __name__=='__main__':main()
