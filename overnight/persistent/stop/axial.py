# Independent accounting from the accepted history at fixed physical time.
import json,math,os,gzip
from pathlib import Path
o=Path(__file__).resolve().parent
def read(n):
 p=o/(n+'.json')
 if p.is_file():return json.loads(p.read_bytes())
 return json.loads(gzip.decompress(p.with_suffix('.json.gz').read_bytes()))
dt=1/120;m=.43;M=2.5;I=2*m*.11**2/3
def norm(u):return sum(x*x for x in u.values())
def ballK(b):return (m*norm(b['velocity'])+I*norm(b['spin']))/2
def axial(x):return x['x']
def account(obs):
 J={'A':0.,'B':0.}
 W=R=0.
 for section in ('events','loads','ground'):
  for e in obs.get(section,[]):
   for i,c in enumerate(e['list']):
    J[c['who']]+=axial(c['J'])
    f=next((p for p in e.get('path',[]) if p['j']==4 and p['k']==i),None)
    R+=axial(f['reaction'] if f else c['R'])
    W+=f['w'] if f else c['work']
 for s in obs['stops']:
  # Axial controls have one binding boot per stop. The stop receipt
  # already includes both its internal reaction and any transmitted load.
  R+=s['reaction']['x']; W+=s['work']
  for c in s['list']:J[c['who']]+=axial(c['J'])
 return dict(signedJ=J,W=W,R=R)
bounds=json.loads((o.parent/'bearing-bound.json').read_bytes())
sole={x['name']:x for x in read('final-one')}
out={'one':[],'pairs':[],'dryMax':{},'sole':{},'record':{}}
for name,item in sole.items():
 a=item['trials'][0]['a']
 q=item['trials'][0]['q']
 seen=[t['q'] for t in item['trials']]
 if a['a'].get('fault'):
  out['sole'][name]=a['a'];continue
 out['sole'][name]=dict(counts=[z['fault'] if 'fault' in z else z['n'] for z in seen],v=q['v'],x=q['x'],gap=q.get('gap'),spin=q['spin'],times=q['times'],onsets=q['onsets'],stops=q['stops'],**account(a),sym=sum(len(t['sym']) for t in item['trials']))
for ref,name in zip(bounds,['slower','locked','faster']):
 a=sole[name]['trials'];u=ref['U'];q=a[0]['q']
 check=account(a[0]['a'])
 ek=.5*I*q['spin']**2+.5*m*(q['v']**2-u**2)
 item=dict(name=name,U=u,count=[t['q']['n'] for t in a],v=q['v'],x=q['x'],spin=q['spin'],ref=ref,measured=check,deltaK=ek,
 deltaP=check['R']-ref['normal_Ns'],workResidual=check['W']+ref['turf_J']+ref['drag_J']-ek,
 worstX=max(abs(t['q']['x']-dt*u) for t in a),worstV=max(abs(t['q']['v']-u) for t in a),worstJ=max(abs(t['q']['contact']-ref['normal_Ns']) for t in a))
 out['one'].append(item)
 print(name,'v x J W workErr maxX maxV maxJ',q['v'],q['x'],check['R'],check['W'],item['workResidual'],item['worstX'],item['worstV'],item['worstJ'])
def time_error(X,Y):
 if len(X)!=len(Y):return None
 return max([0]+[abs(x-y) for x,y in zip(X,Y)])
for row,air in zip(read('final-two-ideal'),read('final-two')):
 truth=row['oracle'];trials=row['trials']
 obs=trials[0]['a']
 result=account(obs)
 U=.2
 x=0
 for i,t in enumerate(truth['rows']):
  end=truth['rows'][i+1]['t'] if i+1<len(truth['rows']) else dt
  x+=(end-t['t'])*t['after'][1]
 predicted=[t['t'] for t in truth['rows'] if t['kind']!='stop']
 internal=[t['t'] for t in truth['rows'] if t['kind']=='stop']
 measured=obs['a']['b'];feet=[f['v'] for f in obs['last']]
 dP=m*measured['velocity']['x']+M*(sum(a['x'] for a in feet)-U)
 dK=ballK(measured)+M/2*(sum(norm(a) for a in feet)-U**2)
 loss=result['W']-dK
 maxerr={}
 for t in trials:
  q=t['q']
  if q.get('fault'):continue
  rt=[s[0] for s in q['stops']]
  err=dict(v=abs(q['v']-truth['v']),x=abs(q['x']-x),gap=abs(q['gap']-truth['gap']),time=time_error(q['times'],predicted),stop=time_error(rt,internal),
    R=abs(q['driver']+sum(s[1]['x'] for s in q['stops'])-truth['driver']),
    W=abs(q['work']+sum(s[2] for s in q['stops'])-truth['work']))
  for k,v in err.items():
   if v is not None:maxerr[k]=max(maxerr.get(k,0),v)
 maxerr.update(loss=abs(loss-truth['loss']),momentum=abs(result['R']-dP),foot=max(abs(v['x']-truth[k]) for v,k in zip(feet,['a','b'])))
 for k,v in maxerr.items():out['dryMax'][k]=max(v,out['dryMax'].get(k,0))
 info=dict(reserve=truth['r'],ref=truth,expectedX=x,measured=result,feet=feet,dP=dP,dK=dK,loss=loss,error=maxerr,
  counts=[t['q'].get('fault') or t['q']['n'] for t in trials],stopCounts=[len(t['q']['stops']) for t in trials],times=trials[0]['q']['times'],stops=trials[0]['q']['stops'],air=[t['q'].get('fault') or t['q']['n'] for t in air['trials']],airTimes=air['trials'][0]['q']['times'],sym=sum(len(t['sym']) for t in trials+air['trials']))
 out['pairs'].append(info)
 print('reserve mm',round(1000*truth['r'],6),info['counts'],info['air'],'work',result['W'],'loss',loss,'sym',info['sym'])
print('max dry',out['dryMax'])
for row in read('final-record'):
 a=row['trials'];b=a[0]['a']
 out['record'][row['name']]=dict(groups=[t['q'].get('fault') or t['q']['n'] for t in a],sym=sum(len(t['sym']) for t in a),v=[t['q'].get('v') for t in a],x=[t['q'].get('x') for t in a],
 ground=b.get('ground',[]),stops=b['stops'],events=[dict(t=e['t'],loads=e['list']) for e in b['events'][:2]],times=a[0]['q']['times'])
print('sole faults',[(k,v.get('counts')) for k,v in out['sole'].items() if v.get('fault') or v.get('sym') or len(set(v.get('counts',[])))>1])
(o/'axial.json').write_text(json.dumps(out,indent=2)+'\n')
