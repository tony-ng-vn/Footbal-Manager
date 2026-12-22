"""Audit only the saved, isolated instantaneous contact solves. No pose or gameplay changes."""
from pathlib import Path
import json,hashlib,gzip,math,sys
p=Path(__file__).resolve().parent
M,MF,R=.43,2.5,.11
I=2/3*M*R*R
def v(a):return tuple(a[t] for t in "xyz")
def dot(a,b):return math.fsum(x*y for x,y in zip(a,b,strict=True))
def cross(a,b):
 x,y,z=a;u,v,w=b
 return (y*w-z*v,z*u-x*w,x*v-y*u)
def add(a,b,f=1):return tuple(x+f*y for x,y in zip(a,b,strict=True))
def mul(a,b):return tuple(x*b for x in a)
def size(a):return math.hypot(*a)
def E(m,a):return m*dot(a,a)/2
def sha(d):return hashlib.sha256(d).hexdigest()
def read(f):return json.loads(f.read_bytes())
def test_group(seed):
 f=p/f'rapid-{seed}.json'
 a=read(f)
 assert a['source']==sha((p/'rapid-read.mjs').read_bytes()) and a['seed']==seed
 assert a['patch']==sha((p.parent/'line/decision.patch').read_bytes())
 q=p/'full'/'line'/str(seed)
 ev=gzip.decompress((q/'events.json.gz').read_bytes())
 assert read(q/'manifest.json')['manifest']==sha((p/'full-line.json').read_bytes())
 assert a['input']==sha(ev)==read(q/'summary.json')['eventHash']
 assert 0<a['count']<len(json.loads(ev))
 events=json.loads(ev)
 assert events[a['count']-1]['time']<=a['end']/20<=events[a['count']]['time']
 seen=[e for e in events[:a['count']] if e['time']>=a['tick0']/20 and e['kind'] in ('strike','touch')]
 assert seen==[h['event'] for g in a['observed'] for h in g['impulses']]
 assert len(a['frames'])==24 and len(a['observed'])==len(seen)
 b0,b1=[r['ball'] for r in a['frames'][-3:-1]]
 chord=20*math.hypot(b1['x']-b0['x'],b1['y']-b0['y'])
 assert abs(chord-a['maxV'][0])<1e-9
 rows=[]
 for u in a['observed']:
  assert not u['posts'] and len(u['constraints'])==len(u['impulses'])==1
  t=u['t'];d=u['dt'];h=u['impulses'][0];e=h['event'];k=h['strike']
  assert e['decisionTick']==u['step']//6 and abs(t-(u['step']+d)/120)<1e-9
  assert not k or (not h['spent'] and h['command']['chosenAt']<=e['decisionTick'])
  v0,w0,v1,w1=[v(u[when][what]) for when in ('incident','raw') for what in ('velocity','spin')]
  n,F,G=map(v,(h['normal'],h['foot'],h['marker']))
  assert abs(size(n)-1)<1e-12 and n[2]==0
  assert abs(size(v1)-e['speed'])<2e-6
  if k:assert abs(size(F)-min(12,h['end']['swing']))<1e-9
  else:assert size(add(F,G,-1))<1e-9
  sep=tuple(u['incident']['position'][key]-(h['start'][key]+(h['end'][key]-h['start'][key])*d) for key in 'xy')
  assert math.hypot(*(a/size(sep)-b for a,b in zip(sep,n[:2])))<1e-9
  # Infer the impulse from the ball alone. Compare the implied opposite impulse,
  # angular increment, restitution and friction against the physical constraints.
  J=mul(add(v1,v0,-1),M);arm=mul(n,-R)
  JO=dot(J,n);JT=add(J,n,-JO)
  F1=add(F,J,-1/MF)
  errP=size(add(mul(add(F1,F,-1),MF),J))
  errL=size(add(mul(add(w1,w0,-1),I),cross(arm,J),-1))
  before=add(add(v0,cross(w0,arm)),F,-1);after=add(add(v1,cross(w1,arm)),F1,-1)
  c0=dot(before,n);c1=dot(after,n)
  assert c0<0<c1 and JO>0
  rest,mu=(.65,.45) if k else (.31,.08)
  errN=abs(c1+rest*c0)
  slip=add(before,n,-c0);resid=add(after,n,-c1)
  assert size(JT)<=mu*JO+1e-10 and dot(slip,JT)<=1e-10
  assert size(resid)<=size(slip)+1e-10 and dot(slip,resid)>=-1e-10
  assert size(resid)<1e-9 or abs(mu*JO-size(JT))<1e-9
  assert max(errP,errL,errN)<1e-9
  ball=E(M,v1)+E(I,w1)-E(M,v0)-E(I,w0)
  effective=ball+E(MF,F1)-E(MF,F)
  marker=ball+E(MF,add(G,J,-1/MF))-E(MF,G)
  assert effective<=1e-8 and abs(marker-effective-dot(J,add(F,G,-1)))<1e-8
  row=dict(time=t,step=u['step'],fraction=d,actor=e['player'],team=e['team'],decision=e['decisionTick']/20,chosen=None if h['command'].get('chosenAt') is None else h['command']['chosenAt']/20,action=e['action'],kind=e['kind'],out=size(v1),incoming=size(v0),normalIn=-c0,normalOut=c1,request=h['command']['swing'],achieved=h['end']['swing'],givenSpeed=size(F),markerSpeed=size(G),deltaV=size(add(G,F,-1)),impulse=J,mm=size(sep)*1000,ballChangeJ=ball,impliedPairJ=effective,sameImpulseMarkerJ=marker,residual=[errP,errL,errN])
  if k:
   for key in ('calm','sweep'):
    trial=h[key];row[key]=size(v(trial['v']));row[key+'Hit']=trial['any']
    if not trial['any']:assert key=='sweep' and v(trial['v'])==v0 and v(trial['w'])==w0
  rows.append(row)
 assert rows[-1]['kind']=='strike' and max(x['out'] for x in rows)==rows[-1]['out']
 last=rows[-1]
 if seed!=2201:
  prev=rows[-2]
  assert prev['kind']=='strike' and prev['team']!=last['team']
  assert last['chosen']<=last['decision']==prev['decision']<prev['time']<last['time']
  assert abs(last['incoming']-prev['out'])<.05
  last.update(delayMs=(last['time']-prev['time'])*1000,priorCommandMs=(prev['time']-last['chosen'])*1000)
 print(seed,len(rows),'solves, chord',round(chord,3),'peak dt(ms)',round(last.get('delayMs',0),6))
 for r in rows:
  if r['kind']=='strike':print(r['actor'],r['action'],*(round(r[key],4) for key in ('incoming','out','calm','sweep','givenSpeed','markerSpeed','impliedPairJ','sameImpulseMarkerJ','mm')))
 return dict(seed=seed,chord=chord,observations=sha(f.read_bytes()),eventHash=a['input'],count=a['count'],all=rows)
groups=[test_group(x) for x in (2201,2203,83167)]
out=p/'rapid-score.json'
data=json.dumps(dict(analysis=sha(Path(__file__).read_bytes()),groups=groups),indent=1,allow_nan=False)+'\n'
if '--save' in sys.argv:
 with out.open('x') as f:f.write(data)
else:assert data==out.read_text()
print('maximum absolute residuals',*[max(r['residual'][i] for g in groups for r in g['all']) for i in range(3)])
