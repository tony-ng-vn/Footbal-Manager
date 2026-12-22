"""Read-only arithmetic check on the actual serialized bytes, with no project imports."""
from pathlib import Path
import json,gzip,math,collections as c
out=Path(__file__).resolve().parent/'replay'
n=c.Counter()
point=lambda p:(p['x'],p['y'],p['z'])
centre=lambda b:tuple(a+d for a,d in zip(point(b['position']),(0,0,.11)))
def mix(p,q,t):return tuple((1-t)*x+t*y for x,y in zip(p,q))
def sub(p,q):return tuple(x-y for x,y in zip(p,q))
def dot(x,y):return sum(u*v for u,v in zip(x,y))
def distance(u):return math.sqrt(dot(u,u))
def closest(a,b):
 delta=sub(b,a)
 rate=dot(delta,delta)
 f=min(1,max(0,-dot(delta,a)/rate)) if rate else 0
 return distance(mix(a,b,f))-.165,f
def near(u,v,eps=1e-10):assert abs(u-v)<eps,(u,v)
def frames(clip):
 frames=clip['frames']
 players=clip['players']
 ids=[p['config']['id'] for p in players]
 assert len(ids)==len(set(ids))
 assert len(frames)==len(clip['checks'])+1
 assert len(frames)==(clip['stop']['k']+2 if clip['stop'] else 241)
 assert clip['duration']==(clip['stop']['time'] if clip['stop'] else 2)
 assert clip['credibleUntil']==min(clip['duration'],(clip['invalid'] or {}).get('time',2))
 for j,p in enumerate(players):
  cfg=p['config']; s=math.sin(cfg['angle']);co=math.cos(cfg['angle'])
  count=0
  for t,obs in enumerate(p['observations']):
   n['private camera frames']+=1
   assert obs['tick']==t and obs['time']==t/20
   assert t*6<len(frames)-1
   pose=frames[t*6]['poses'][j]
   near(obs['x'],co*(pose['x']-cfg['x'])+s*(pose['y']-cfg['y']))
   near(obs['phase'],pose['phase'])
   d=obs['sighting']
   if d:
    assert set(d)=={'x','y','age'}
    capture=t-cfg['delay']
    near(d['age'],(t-capture)/20)
    assert 0<=capture<=t and cfg['openAt']<=capture<cfg.get('hideFrom',math.inf)
    q=frames[capture*6]['ball']['position']
    x=q['x']-cfg['x'];y=q['y']-cfg['y']
    near(d['x'],co*x+s*y);near(d['y'],co*y-s*x)
    count+=1
    n['verified delivered sightings']+=1
   if t<len(p['decisions']):
    a=p['decisions'][t]
    assert a['sighting']==d and a['tick']==t
    if a['choice']=='go' and cfg['arm']=='chosen':
     assert d and count>=2 and t<=13
     n['private go']+=1
  for f in frames:
   pose=f['poses'][j]; assert pose['id']==ids[j]
   for b in pose['boots']:
    index=b['plant']
    if index!=None:assert index in range(len(p['anchors']))
 n['recordings']+=1;n['frames']+=len(frames)
 events={h['k']:h for h in clip['hits']+clip['rejected']}
 assert len(events)==len(clip['hits'])+len(clip['rejected'])
 for k,spans in enumerate(clip['checks']):
  a,b=frames[k:k+2]; assert a['k']==k and b['k']==k+1
  h=events.get(k)
  end=clip['stop']['fraction'] if clip['stop'] and clip['stop']['k']==k else 1
  assert spans[-1]['to']==end and spans[0]['from']==0
  if h:
   assert len(spans)==2
   n['splits']+=1
   near(h['time'],(k+h['fraction'])/120)
   assert h['tick']*6+h['substep']==k and 0<=h['fraction']<=end
   assert h['incident']['position']==h['outgoing']['position']
   j=ids.index(h['player']); f=int(h['side']=='Right')
   p,q=[point(z['poses'][j]['boots'][f][h['part']]) for z in [a,b]]
   assert p==point(h['start']) and q==point(h['end'])
   for x,y in zip(sub(q,p),point(h['velocity'])):near(x*120,y)
   gap=distance(sub(centre(h['incident']),mix(p,q,h['fraction'])))-.165
   near(gap,h['gap'])
   if clip['measure']['clean']:assert abs(gap)<.002 and h['closing']>0
  else:assert len(spans)==1
  for i,span in enumerate(spans):
   left,right=span['from'],span['to']
   assert len(span['gaps'])==4*len(players)
   if h and i==0:
    start,finish=centre(a['ball']),centre(h['incident'])
    assert right==h['fraction']
   else:
    start=centre(h['outgoing']) if h else centre(a['ball'])
    finish=centre(b['ball'])
    if right<1:finish=mix(start,finish,(right-left)/(1-left))
   for j,pose in enumerate(a['poses']):
    for slot,part in enumerate(['toe','heel','toe','heel']):
     p,q=[point(z['poses'][j]['boots'][slot//2][part]) for z in [a,b]]
     u=sub(start,mix(p,q,left));v=sub(finish,mix(p,q,right))
     gap,t=closest(u,v)
     saved,at=span['gaps'][4*j+slot]
     near(saved,gap)
     assert left-1e-12<=at<=right+1e-12
     near(distance(mix(u,v,(at-left)/(right-left) if right>left else 0))-.165,gap)
     n['verified landmark minima']+=1
     if clip['measure']['clean']:
      assert gap>=-.002
      if i==1 and (ids[j],slot//2,part)!=(h['player'],int(h['side']=='Right'),h['part']):
       assert gap>-1e-9
 for e in clip['measure']['events']:
  if not e['credit']:continue
  assert clip['measure']['clean'] and e['through']
  j=ids.index('home-8' if e['who']=='A' else 'away-8')
  support=int(e['side']=='Left')
  plant=[frames[k]['poses'][j]['boots'][support]['plant'] for k in (e['k'],e['k']+1)]
  assert plant[0]!=None and plant[0]==plant[1]
  n['supported events']+=1
for f in ['clips.jsonl.gz','held-out.jsonl.gz','residual-9868816.jsonl.gz']:
 for line in gzip.open(out/f):frames(json.loads(line))
print(json.dumps(n,sort_keys=True))
