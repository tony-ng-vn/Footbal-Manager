"""Compute from the raw records. No simulation or policy changes."""
import json,os,sys,csv,io,gzip,hashlib,math
from pathlib import Path
from collections import Counter
from inspect import raw,read
A=Path(os.environ['A'])
def put(path,s):
 file=A/path
 b=s.encode('ascii')
 if path.endswith('.gz'):b=gzip.compress(b,compresslevel=5,mtime=0)
 if '--verify' in sys.argv:assert file.read_bytes()==b,path
 else:
  with file.open('xb') as f:f.write(b)
def serial(x):return json.dumps(x,indent=2)+'\n'
def count(values):return sum(bool(x) for x in values)
def dense(q):
 h=q['hits'];w=q['warnings']
 first=h[0] if h else None;second=h[1] if len(h)>1 else None
 return dict(raw=bool(first),first=q['first'],supported=q['first'] and not w['firstUnsupported'],forward=q['forward'],
  driven=q['driven'],long=q['sustained'],next=q['next'],launched=q['launched'],wasted=q['launched'] and not q['driven'],
  rawSecond=bool(second),rawAfter100=bool(second and second['time']-first['time']>.1),
  bothSupported=bool(second and not (w['firstUnsupported'] or w['secondUnsupported'])),
  bothLong=q['next'] and q['support']['rig']['sustained'] and q['check']['secondRig']['sustained'],
  skinOver5=bool(first and abs(q['check']['skinMm'])>5),
  forwardSkinOver5=q['forward'] and abs(q['check']['skinMm'])>5,
  throughFull=not q['check']['cutoff'],cleanMiss=not h and not q['check']['cutoff'],
  timingRaw=q['timingCredit'],timingClean=q['timingCredit'] and not q['check']['cutoff'],
  supportLoss=bool(first and (w['firstUnsupported'] or w['secondUnsupported'])),
  stoppedEarly=bool(second and (w['early'] or w['afterRepeat'])),short=w['short'],
  noPrior=count(d['sighting'] for d in q['decisions'])==0,onePrior=count(d['sighting'] for d in q['decisions'])==1,
  neverBy650=not any(d['sighting'] for d in q['observations'] if d['time']<=.65),
  fewerTwo=count(d['sighting'] for d in q['observations'] if d['time']<=.65)<2,
  noFirstBeforeCutoff=not q['first'] and bool(q['check']['cutoff']),bodyBeforeFirst=bool(w['body'] and (not h or q['check']['body']['time']<=first['time'])))
def totals(qs):
 ds=[dense(q) for q in qs]
 attrs=list(ds[0])
 def sumflags(data):return {k:count(q[k] for q in data) for k in attrs}
 def warnings(xs):
  flags=list(qs[0]['warnings'])
  return {'n':len(xs),**{f:count(x['warnings'][f] for x in xs) for f in flags},
   'eitherPlant':count(dense(x)['supportLoss'] for x in xs),'anyEarly':count(dense(x)['stoppedEarly'] for x in xs),
   'missingRigWindow':count(x['hits'] and (x['support']['rig'] is None or (len(x['hits'])>1 and x['check']['secondRig'] is None)) for x in xs)}
 def stats(data):
  a=sorted(y for y in data if y is not None)
  return dict(n=len(a),minimum=a[0],median=(a[len(a)//2]+a[(len(a)-1)//2])/2,maximum=a[-1]) if a else {'n':0}
 forward=[x for x in qs if x['forward']]
 credible=[x for x in qs if x['first']]
 return dict(n=len(qs),sides=sumflags(ds),pairs=sumflags([{k:ds[i][k] and ds[i+1][k] for k in attrs} for i in range(0,len(ds),2)]),
  warnings={k:warnings([x for x in qs if condition(x)]) for k,condition in {
   'all':lambda x:True,'rawFirst':lambda x:x['hits'],'rawSecond':lambda x:len(x['hits'])>=2,'credibleFirst':lambda x:x['first'],
   'rawAfter100':lambda x:len(x['hits'])>=2 and x['hits'][1]['time']-x['hits'][0]['time']>.1}.items()},
  causes=dict(Counter(x['cause'] for x in qs)),exits=dict(Counter(x['exit']['reason'] for x in qs)),
  invalid=dict(Counter(x['check']['cutoff']['reason'] for x in qs if x['check']['cutoff'])),
  forwardOnly=dict(rootTravelM=stats(x['recovery']['travel'] for x in forward),separationM=stats(x['follow']['range'] for x in forward),
   supportMm=stats(x['support']['rig']['contactMm'] for x in forward),spanMm=stats(x['support']['rig']['spanMm'] for x in forward),
   heelMm=stats(x['support']['fullHeelMm'] for x in forward),skinMm=stats(x['check']['skinMm'] for x in forward),
   earlyRelease=count(not x['support']['rig']['locked'] for x in forward),skinOver5=count(abs(x['check']['skinMm'])>5 for x in forward)),
  credibleOnly=dict(skinMm=stats(x['check']['skinMm'] for x in credible),skinOver5=count(abs(x['check']['skinMm'])>5 for x in credible)))
def compare(rs,candidate,base):
 pairs={}
 for i in range(0,len(rs),2):
  r,l=rs[i:i+2];assert r['key']==l['key'] and r['side']=='Right' and l['side']=='Left'
  pairs[r['key']]=[[z['results'][arm] for z in (r,l)] for arm in (candidate,base)]
 assert len(pairs)==len(rs)//2
 result={}
 for how in ['all','clean']:
  ps={k:v for k,v in pairs.items() if how=='all' or all(x['check']['cutoff'] is None for p in v for x in p)}
  out={'n':len(ps)}
  for field in ['first','forward','driven','sustained','next']:
   a,b=[{key for key,z in ps.items() if all(q[field] for q in z[i])} for i in range(2)]
   out[field]=dict(a=len(a),b=len(b),gains=sorted(a-b),losses=sorted(b-a))
  result[how]=out
 return result
def audit(r):
 q=r['results']
 for name,x in q.items():
  h=x['hits'];w=x['warnings'];c=x['check'];cut=c['cutoff'];b=c['body'];f=c['fault']
  assert x['elapsed']==2
  assert not cut or cut['time']==min(y['time'] for y in [f,b] if y is not None)
  assert bool(h and (not cut or cut['time']>h[0]['time']))==x['first']
  assert bool(x['first'] and h[1:] and not any(w.values()))==x['next']
  assert (x['cause']=='reached again')==x['next']
  assert x['path'] and x['player']==q['stride']['player']
  assert x['root0']==q['stride']['root0'] and x['phase0']==q['stride']['phase0']
  if not x['launched']:assert x['path']==q['stride']['path']
  if name=='reserve' and x['launched']:
   assert x['exit']['tick']<=13 and sum(bool(d['sighting']) for d in x['decisions'])>=2
   assert x['exit']['forecast']['gap']<=0
  for event in h:
   assert abs((event['k']+event['fraction'])/120-event['time'])<1e-13
   assert 6*event['tick']+event['substep']==event['k'] and event['player']==x['player']
  if x['forward']:
   assert x['first'] and x['support']['rig']['through'] and not w['early']
   assert x['recovery']['travel']>=.5 and x['recovery']['minSpeed']>0 and x['follow']['time']<=2
   assert not cut or cut['time']>x['follow']['time']
   v=h[0]['outgoing']['velocity']
   assert v['x']>=3 and v['x']>abs(v['y'])
  if x['next']:
   assert h[1]['time']>h[0]['time']+.1 and h[0]['time']<c['separated']<h[1]['time']
   assert x['support']['rig']['through'] and c['secondRig']['through']
   assert x['follow'] and x['recovery']['travel']>=.5 and x['recovery']['minSpeed']>0
def emit(r,name,arm,details):
 x=r['results'][arm];st=r['results']['stride'];inp=r['input'];h=x['hits'];s=x['support'];rig=s['rig'] or {}; c=x['check'];cut=c['cutoff'] or {};w=x['warnings']
 def hfields(i):
  item=h[i] if i<len(h) else {}; v=item.get('outgoing',{}).get('velocity',{})
  phase=details['events'][i]['phase'] if details and item else None
  return [item.get(k) for k in ['k','fraction','time','side','part']]+[phase]+[v.get(k) for k in 'xyz']
 return [name,r['key'],r['side'],arm,x['player'],inp['direction'],inp['speed'],inp['distance'],inp['lane'],inp['pace'],inp['phase'],inp['delay'],x['root0'],x['phase0'],
  x['exit']['time'],x['exit']['choice'],x['exit']['reason'],int(x['launched']),len(h),*hfields(0),*hfields(1),x['elapsed'],x['horizon'],x['check']['nearest']['gapMm'],
  (c['later'] or {}).get('gapMm'),c['skinMm'],c['secondSkinMm'],rig.get('contactMm'),rig.get('spanMm'),s.get('fullHeelMm'),(c['secondRig'] or {}).get('contactMm'),
  x['recovery']['travel'] if h else None,(x['follow'] or {}).get('range'),cut.get('time'),cut.get('reason'),x['cause'],' '.join(k for k,v in w.items() if v),
  *(int(x[f]) for f in ['first','forward','driven','sustained','next']),x['path'],st['path'],st['cause'],int(st['forward']),int(st['next'])]
def headers():
 he=lambda i:[s+str(i) for s in 'k fraction time side part phase outX outY outZ'.split()]
 return ['panel','key','side','arm','player','degrees','releaseMps','launchX','launchLane','pace','phaseInput','delayTicks','root0','phase0','exitS','decision','reason','launched','hits',
  *he(1),*he(2),'seconds','horizonS','minGapMm','laterGapMm','skinMm','skin2Mm','supportMm','spanMm','fullHeelMm','secondSupportMm','travelM','separationM',
  'cutoffS','warning','cause','flags','first','forward','driven','long','next','pathSHA256','strideSHA256','strideCause','strideForward','strideNext']
panels=read('freeze')['groups']
extras=['round10-axis','match-trial','phase2.7','nearby','slow2.2','slow3.2','slow4.2']
rpt={};allrows={};ledger=io.StringIO();wr=csv.writer(ledger,lineterminator='\n');wr.writerow(headers());N=0
for name in panels+extras:
 rows=raw(name);s=read(name);arms=list(s['totals'])
 if name in panels:allrows[name]=rows
 proofs={(v['key'],v['side'],v['arm']):v for v in raw(name+'-events')} if name in panels else {}
 for row in rows:
  audit(row)
  for arm in arms:
   p=proofs.pop((row['key'],row['side'],arm)) if name in panels else None
   if p:assert p['startGapMm']>0 and not p['rejected'] and p['steps']==240 and len(p['events'])==len(row['results'][arm]['hits'])
   line=emit(row,name,arm,p)
   assert len(headers())==len(line)
   wr.writerow(line);N+=1
 assert not proofs
 byarm={arm:totals([r['results'][arm] for r in rows]) for arm in arms}
 pairs={arm:compare(rows,'reserve',arm) for arm in arms if arm!='reserve'}
 for arm,r in byarm.items():
  assert sum(r['causes'].values())==len(rows)
  for x in ['first','forward','driven','next']:assert r['pairs'][x]==s['pairs'][arm][x] and r['sides'][x]==s['totals'][arm][x]
  if arm!='reserve':
   for x in ['first','forward','driven','sustained','next']:
    for k in ['gains','losses']:assert sorted(s['deltas']['reserve-'+arm][x][k])==pairs[arm]['all'][x][k]
 rpt[name]={'draws':len(rows)//2,'arms':byarm,'reserveVersus':pairs}
 print(name,len(rows)//2,'draws',len(rows)*len(arms),'paths',sum(q['sides']['next'] for q in byarm.values()),'credited continuations')
put('ledger.csv.gz',ledger.getvalue())
put('metrics.json',serial(rpt))
def better(name,base):
 p=rpt[name]['reserveVersus'][base]['all']['forward'];return p['a']>p['b']
sight=read('vision')
decisions={'betterThanClockCross':better('cross','clock'),'betterThanStrideCross':better('cross','stride'),'betterThanOriginalCross':better('cross','original'),
 'noLostNext':all(not rpt[n]['reserveVersus'][a]['all']['next']['losses'] for n in panels for a in ['clock','original','stride']),
 'neverOrSingleDeclines':all(sight['totals'][n]['launched']==0 for n in ['dark','single']),
 'betterThanClockUnseen':better('unseen','clock')}
gates={'criteria':decisions,'advance':all(decisions.values()),'addedSecond':any(rpt[n]['reserveVersus']['stride']['all']['next']['gains'] for n in panels)}
put('gate.json',serial(gates))
print('Ledger rows',N,gates)
