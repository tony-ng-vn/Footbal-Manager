from afterplay import *
from retention import SEEDS
from statistics import mean
from math import hypot
import sys
def v(q):return complex(q['x'],q['y'])
def u(f):return complex(f['vx'],f['vy'])
def target(q):return v(q['pose']['target'])-v(q)
def selfHit(e):return [q for q in e['events'] if q['kind'] in ('touch','strike') and q.get('player')==e['source']['label']['actor'] and e['source']['label']['time']<=q['time']<=e['source']['label']['time']+1.2]
def witness(q):
 o=q['observation'];b=o['ball'];r=q['pose']
 hold=r['reason']=='Recover balance after contact.'
 if hold:
    assert abs(target(q))==0 and r['action']=='hold' and o['felt'] and b and abs(u(b))>1.5 and abs(v(q)-v(b))<1.1
 a=u(q)
 return dict(act=r['action'],self=abs(a),ask=abs(target(q)),fresh=b and b['age']==0,
             near=abs(v(q)-v(q['opponent'])),recover=o['inRecovery'],held=hold,
             back=abs(a)>.1 and dot(a,target(q))<0,chase=r['reason']=='Get behind the ball to carry.',load=r['swing']>0)
def case(e):
 f=e['frames'];s=e['source'];label=s['label']
 assert f[16]['at']==e['t']
 hits=selfHit(e)
 assert hits and hits[0]['time']==label['time'] and hits[0]['decisionTick']==e['t']
 assert 0<=label['time']-e['t']/20<=.05000001
 stamps=[4,16,17,20,26,40]
 r=dict(label=label,hit=hits[0]['kind'],before=witness(f[4]),incoming=witness(f[16]),first=witness(f[17]),isolation=s['d']>=4,
    flag=s['earlyEvent'],complete=not s.get('skip'),intercept=len(hits),short=min([b['time']-a['time'] for a,b in zip(hits,hits[1:])] or [9]),travel=s.get('run'))
 if not r['complete']:return r
 assert len(f)>40
 r['velocity']=[round(abs(u(f[k])),6) for k in stamps]
 r['next']=[witness(q) for q in f[17:41]]
 r['proxy']=min(q['clearance'] for q in f[17:41])<.02
 entries=sum(z['held'] and (i==0 or not r['next'][i-1]['held']) for i,z in enumerate(r['next']))
 exits=sum(not z['held'] and r['next'][i-1]['held'] for i,z in enumerate(r['next']) if i)
 r['hold']=[entries,exits,sum(z['held'] for z in r['next'])]
 r['pass']=sum(h['kind']=='strike' and h['action']=='pass' for h in hits)
 r['carry']=sum(h['kind']=='strike' and h['action']=='carry' for h in hits)
 r['control']=[q['time'] for q in e['events'] if q['kind']=='control' and q.get('player')==label['actor'] and label['time']<=q['time']<=label['time']+1.2]
 energy=[]
 for j in range(17,41):
    if j+1>=len(f):continue
    d=f[j];vel=u(d)
    energy.append((abs(vel),abs(u(f[j+1]))-abs(vel),abs(target(d)),dot(target(d),vel)/(abs(vel) or 1),d['pose']['action']))
 r['pair']=energy
 return r
def readall():
 out=[]
 for seed in SEEDS:
    q=unz(f'post-{seed}.json.gz')
    assert q['signature']==digest((D/'post.mjs').read_bytes())
    assert q['stream']==read(f'space-{seed}.json')['digest']
    assert q['basis']==digest((D/f'after-sim-{seed}.json.gz').read_bytes())
    assert [e['source'] for e in q['episodes']]==unz(f'after-sim-{seed}.json.gz')['rows']
    out.extend(case(e) for e in q['episodes'])
 assert len(out)==128
 return out
def brief(c):
 count=lambda fn:sum(bool(fn(r)) for r in c)
 moving=[q for q in c if q['before']['self']>=2]
 d=dict(n=len(c),initial=Counter(r['hit'] for r in c),before2=len(moving),
      slowed=sum(r['before']['self']-r['incoming']['self']>1 for r in moving),
      first=Counter(r['first']['act'] for r in c),governing=Counter(r['incoming']['act'] for r in c),
      incomingSlow=count(lambda r:r['incoming']['self']<2),
      holdFirst=count(lambda r:r['first']['held']),
      inRecoveryFirst=count(lambda r:r['first']['recover']),freshFirst=count(lambda r:r['first']['fresh']),
      slowFirst=count(lambda r:r['first']['self']<2),shortGap=count(lambda r:r['short']<=.1))
 if any(not r['complete'] for r in c) or not c:return d
 flat=[q for r in c for q in r['next']]
 pairs=[q for r in c for q in r['pair']]
 d.update(speedSeries=[median(v) for v in zip(*(r['velocity'] for r in c))],
    holdChanges=[sum(x) for x in zip(*(r['hold'] for r in c))],
    heldAny=count(lambda r:r['hold'][0]),slow=count(lambda r:r['travel']<2),proxy=count(lambda r:r['proxy']),
    commonMove=median(r['travel'] for r in c),requests=Counter(q['act'] for q in flat),
    heldWhileRecovering=sum(q['held'] and q['recover'] for q in flat),
    chasingCarry=sum(q['chase'] for q in flat),
    askedSmall=sum(q['ask']<.75 for q in flat),askedAgainst=sum(q['back'] for q in flat),
    feeling=sum(bool(q['fresh']) for q in flat),
    releases=count(lambda r:r['carry']>0),neverAgain=count(lambda r:r['intercept']==1))
 d['braking']={}
 for action in ('hold','chase','carry','pass','all'):
    z=[q for q in pairs if (action=='all' or q[-1]==action)]
    if z:d['braking'][action]=dict(n=len(z),median=median(q[1] for q in z),short=sum(q[2]<.75 for q in z),
                   against=sum(q[3]<0 and q[0]>.1 for q in z),slower=sum(q[1]<-.05 for q in z))
 return d
if __name__=='__main__':
 allrows=readall()
 full=[r for r in allrows if r['complete']]
 clear=[r for r in full if not r['flag']]
 study=dict(all=allrows,full=full,clear=clear,room=[r for r in clear if r['isolation']],
      beforeFast=[r for r in clear if r['incoming']['self']>=2],collisionFree=[r for r in clear if not r['proxy']],
      hold=[r for r in clear if r['hold'][0]],noHold=[r for r in clear if not r['hold'][0]],
      noHoldRoom=[r for r in clear if not r['hold'][0] and r['isolation']])
 report={k:brief(v) for k,v in study.items()}
 for k,r in report.items():print(k,r['n'],r['governing'],r['incomingSlow'],r['before2'],r['slowed'],r['holdFirst'],r.get('holdChanges'),r.get('speedSeries'),r.get('slow'))
 if 'save' in sys.argv:
    with (D/'post-score.json').open('x') as fp:json.dump(report,fp,indent=2)
