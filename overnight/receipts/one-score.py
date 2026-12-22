"""Verify a crossed single-control panel. The unit is the seed, never a decision tick."""
from pathlib import Path
import json,sys,math,hashlib
from collections import Counter
from statistics import median
p=Path(__file__).resolve().parent
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def sig(e):
 return (e['kind'],e['player'],e['action']) if e else None
def kind(a,b):
 if (a is None) != (b is None):return 'oneAbsent'
 if a is None:return 'bothAbsent'
 if a['team']!=b['team']:return 'opposition'
 if a['player']!=b['player']:return 'teammate'
 if a['kind']!=b['kind']:return 'contact'
 if a['action']!=b['action']:return 'action'
 return 'same'
def project(r):
 q=r['firstRequest']
 pair={'press':[.64,.86],'direct':[.32,.65]}[r['key']]
 assert [r['from'],r['to']]==(pair if r['team']==0 else pair[::-1])
 o=dict(request=bool(q),hashChanged=r['changed'],firstBody=r['firstBody'],firstFrame=r['firstFrame'],firstLabel=r['firstLabel'],firstBall=r['firstBall'])
 if not q:
  assert o['firstBody'] is None and o['firstBall'] is None
  return o
 j=q['tick']; a=q['actors']; assert a and j/20==q['second'] and 0<=j<=400
 assert r['changed'] and o['firstFrame']<=j
 assert all(o[k] is None or j<o[k] for k in ('firstBody','firstBall'))
 assert all(x['id']==x['p']['id'] and x['p']['team']==r['team'] and len(x['obs']['input'])==64 and x['obs']['act']==x['u']['action'] and x['otherAction']==x['v']['action'] for x in a)
 for x in a:
  assert math.isclose(math.dist([x['u']['target'][t] for t in 'xy'],[x['v']['target'][t] for t in 'xy']),x['waypoint'],abs_tol=1e-11)
  assert [d['ms'] for d in x['movement']]==[50,200,500,1000]
  assert x['waypoint']>0 or x['angle']>0 or x['u']['swing']!=x['v']['swing']
 for i,e in enumerate(q['next']):
  assert bool(e)==(q['eventCounts'][i]>0)
  if e:assert j/20-1e-9<=e['time']<=j/20+4 and e['kind'] in ('touch','strike')
 for e in q['own']:
  if e:assert any(x['id']==e['player'] for x in a)
 assert q['nextDifferent']==(sig(q['next'][0])!=sig(q['next'][1]))
 d=q['firstDiff']
 if d:
  assert d['index']<max(q['eventCounts']) and sig(d['a'])!=sig(d['b'])
  assert (d['index']==0)==q['nextDifferent']
  if d['index']==0:assert q['next']==[d['a'],d['b']]
 else:assert not q['nextDifferent'] and len(set(q['eventCounts']))==1
 o.update(t=q['second'],actors=[x['id'] for x in a],labels=['/'.join([x['u']['action'],x['v']['action']]) for x in a],
  labelDiff=any(x['u']['action']!=x['v']['action'] for x in a),
  priorFrame=o['firstFrame']<j,priorLabel=o['firstLabel'] is not None and o['firstLabel']<j,
  target=max(x['waypoint'] for x in a),dist1=max(x['movement'][-1]['between'] for x in a),ball1=a[0]['movement'][-1]['ball'],
  next=kind(*q['next']),first4=kind(d['a'],d['b']) if d else 'same',
  nextOwn=kind(*q['own']),nextSameTime=(abs(q['next'][0]['time']-q['next'][1]['time'])<1e-9 if all(q['next']) else None))
 return o
def panel(i):
 f=p/f'one-setting-{i}.json'
 data=json.loads(f.read_bytes())
 for k,src in [('script','one-setting.mjs'),('wrapper','joint-batch.py'),('patch','../Joint.patch')]:
  assert data[k]==sha(p/src)
 assert data['job']==i and data['version'].startswith('v24.') and [int(n) for n in data['args']]==[r['seed'] for r in data['data']]
 for r in data['data']:
  assert r['reference']==r['repeat']==r['sham']
  assert len({r['base'],*(a['initial'] for a in r['panel'])})==5
  assert [(a['team'],a['key']) for a in r['panel']]==[(k,t) for k in (0,1) for t in ['press','direct']]
  for a in r['panel']:assert a['changed']==(a['stream']!=r['reference'])
  yield {'seed':r['seed'],'file':sha(f),'arms':{('home','away')[a['team']]+'-'+a['key']:project(a) for a in r['panel']}}
def count(values):
 return dict(sorted(Counter(values).items()))
def series(a):
 r=[q for q in a if q['request']]
 n=dict(total=len(a),request=len(r),hashes=sum(x['hashChanged'] for x in a),late=sum(not x['request'] and x['hashChanged'] for x in a),labelChange=sum(x['labelDiff'] for x in r),multiple=sum(len(x['actors'])>1 for x in r),earlierFrame=sum(x['priorFrame'] for x in r),earlierLabel=sum(x['priorLabel'] for x in r),ballChange1=sum(x['ball1']>1e-8 for x in r))
 for k in ('t','target','dist1','ball1'):
  nums=[x[k] for x in r];n[k]=[round(g(nums),6) for g in (min,median,max)] if nums else None
 for k in ('next','first4','nextOwn'):n[k]=count(x[k] for x in r)
 n['newNextPlayer']=sum(n['next'].get(k,0) for k in ('teammate','opposition'))
 n['new4Player']=sum(n['first4'].get(k,0) for k in ('teammate','opposition'))
 n['pair']=count(v for x in r for v in x['labels'])
 return n
if __name__=='__main__':
 pilot,=panel('p01');assert pilot['seed']==83167
 trials=[d for i in range(8) for d in panel('batch'+str(i))]
 assert [r['seed'] for r in trials]==list(range(9898000,9898032))
 summary={k:series([x['arms'][k] for x in trials]) for k in pilot['arms']}
 for k,r in summary.items():print(k,r['request'],r['labelChange'],r['next'],r['first4'],r['t'],r['earlierLabel'],r['earlierFrame'],r['late'])
 out=dict(summary=summary,pilot=pilot,rows=trials)
 f=p/'one-score.json'
 if '--save' in sys.argv:
  with f.open('x') as g:json.dump(out,g,indent=1)
 else:assert json.loads(f.read_bytes())==out
