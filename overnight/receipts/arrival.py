"""Offline measure of receiver travel, in metres. Arrays run backwards from the receive frame."""
from pathlib import Path
import math, json, statistics, hashlib
from collections import Counter
D=Path(__file__).resolve().parent
def deg(a,b):
    v=math.hypot(*a)*math.hypot(*b)
    if v<1e-9:return None
    return math.degrees(math.acos(min(1.,max(-1.,sum(x*y for x,y in zip(a,b))/v))))
def velocity(a,b,dt):return tuple((k-j)/dt for j,k in zip(a,b))
def assess(row,end=.2,limit=2):
    hz=row['clock'];j=round(end*hz);i=j+round(.4*hz)
    p=row['p'];b=row['b'];gap=row['gap']
    if i>=min(len(p),len(b)):return {'invalid':'short'}
    if not math.isfinite(gap) or not all(math.isfinite(q) for a in (p,b) for xy in a[j:i+1] for q in xy):
        return {'invalid':'missing'}
    if gap>limit:return {'invalid':'distance'}
    receiver=velocity(p[i],p[j],(i-j)/hz);ball=velocity(b[i],b[j],(i-j)/hz)
    pace=math.hypot(*receiver);s=math.hypot(*ball)
    if pace>11 or s<.5 or s>35:return {'invalid':'speed'}
    angle=deg(receiver,ball);c=row['chord'];cangle=deg(receiver,c)
    headings=['slow','opposite','following','oblique']
    k=0 if pace<1 else 1 if angle>=150 else 2 if angle<=30 else 3
    f=lambda v,d: 2<=pace<=4 and 1<=math.hypot(*v)<=5 and d is not None and d>=150
    steps=[velocity(b[h],b[h-1],1/hz) for h in range(i,j,-1)]
    spread=max(math.dist(ball,t) for t in steps)
    jump=max((deg(a,b) or 0) for a,b in zip(steps,steps[1:]) if min(math.hypot(*a),math.hypot(*b))>.5) if any(min(math.hypot(*a),math.hypot(*b))>.5 for a,b in zip(steps,steps[1:])) else None
    return dict(kind=headings[k],direction=angle,pace=pace,ball=s,gap=gap,loose=f(ball,angle),
       wider=1<=pace<=5 and .5<=s<=7 and angle is not None and angle>=135,
       chord_loose=f(c,cangle),chord_wider=1<=pace<=5 and .5<=math.hypot(*c)<=7 and cangle is not None and cangle>=135,
       constant_ball_steps=spread<.05,step_spread=spread,disagreement=math.dist(c,ball),bend=deg(c,ball),jump=jump)
def evaluate(rows,end=.2,limit=2):
    z=[assess(row,end,limit) for row in rows]
    failed=Counter(r['invalid'] for r in z if 'invalid'in r)
    ok=[r for r in z if 'invalid' not in r]
    assert sum(failed.values())+len(ok)==len(rows)
    if not ok:return dict(n=len(rows),used=0,failed=dict(failed))
    s=dict(n=len(rows),used=len(ok),failed=dict(failed))
    def qs(key):
        x=sorted(a[key] for a in ok if a[key] is not None)
        if not x:return None
        return [round(x[round(len(x)*v/4-.5)],4) for v in (1,2,3)] if len(x)<2 else [round(v,4) for v in statistics.quantiles(x,n=4,method='inclusive')]
    for h in ['slow','opposite','following','oblique']:s[h]=sum(r['kind']==h for r in ok)
    assert sum(s[k] for k in ['slow','opposite','following','oblique'])==s['used']
    for k in ['loose','wider','chord_loose','chord_wider','constant_ball_steps']:s[k]=sum(r[k] for r in ok)
    s['pace_2to4']=sum(2<=r['pace']<=4 for r in ok)
    s['pace_4plus']=sum(r['pace']>4 for r in ok)
    s['ball_1to5']=sum(1<=r['ball']<=5 for r in ok)
    s['ball_5plus']=sum(r['ball']>5 for r in ok)
    s['ball_angle']=sum(1<=r['ball']<=5 and r['kind']=='opposite' for r in ok)
    s['pace_angle']=sum(2<=r['pace']<=4 and r['kind']=='opposite' for r in ok)
    s['turn30']=sum((r['jump'] or 0)>30 for r in ok)
    s['chord10']=sum((r['bend'] or 0)>10 for r in ok)
    s['quartiles']={k:qs(k) for k in ['gap','pace','ball','direction','step_spread','disagreement','bend','jump']}
    return s
def report(rows):
    return dict(main=evaluate(rows),strict=evaluate(rows,limit=1),all_gaps=evaluate(rows,limit=math.inf),
      early=evaluate(rows,.32),late=evaluate(rows,.08),short=evaluate([r for r in rows if 8<=r['length']<=16]))
def save(key,body):
    s=body['counts']['main']
    with (D/('arrival-'+key+'.json')).open('x') as f:json.dump(body,f,indent=1,allow_nan=False)
    print(key,s['used'],s.get('loose'),s.get('wider'),s.get('slow'),s.get('opposite'),s.get('quartiles',{}).get('ball'),s.get('failed'))
