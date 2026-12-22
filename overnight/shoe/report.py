"""Read-only aggregation and independent checks of the reported raw rows."""
from pathlib import Path
from collections import Counter,defaultdict
from math import isclose,sqrt,dist,acos,degrees
from statistics import median
from hashlib import sha256
import json,gzip,csv,io,sys
S=Path(__file__).resolve().parent
F=S/'final'
def jsonfile(p):return json.loads(p.read_text())
flight=jsonfile(S/'kinematics.json')
def emit(name,data):
 p=S/name
 if '--check' in sys.argv:assert p.read_bytes()==data,name
 else:
  with p.open('xb') as out:out.write(data)
def write(name,obj):emit(name,(json.dumps(obj,indent=2,allow_nan=False)+'\n').encode())
def table(name,rows):
 assert rows
 f=io.StringIO()
 c=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
 c.writeheader()
 c.writerows(rows)
 emit(name,f.getvalue().encode())
def load(label):
 meta=jsonfile(F/(label+'.json'))
 raw=gzip.decompress((F/(label+'.json.gz')).read_bytes())
 assert sha256(raw).hexdigest()==meta['hash']
 rows=json.loads(raw)
 assert len(rows)==meta['all']['n']==len(set(r['name'] for r in rows))
 assert meta['revision']=='boxed'
 return rows
def stats(values):
 x=sorted(v for v in values if v is not None)
 if not x:return dict(n=0)
 k=.9*(len(x)-1)
 i=int(k)
 return dict(n=len(x),min=x[0],median=median(x),p90=x[i]+(k-i)*(x[min(len(x)-1,i+1)]-x[i]),max=x[-1])
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def norm(a):return sqrt(dot(a,a))
def angle(a,b):return degrees(acos(min(1,max(-1,dot(a,b)/(norm(a)*norm(b))))))
def near(x,y,tol=1e-7):assert isclose(x,y,abs_tol=tol,rel_tol=1e-9),(x,y)
def code(first,h):
 if first['kind'] not in ['clear','hit']:return 'censored'
 if not h or h.get('kind')=='clear':return 'clear' if first['kind']=='clear' else 'miss'
 if h.get('kind')=='unresolved':return 'unresolved'
 if first['kind']=='clear':return 'false'
 return 'same' if h['name']==first['name'] else 'wrong'
def check(r):
 a=r['first']
 assert r['baseline']['code']==code(a,r['old'])
 assert r['result']['code']==code(a,r['trial'])
 if a['kind']=='hit':
  h=r['verification']
  assert h['confirmed'] and h['mm'][0]>0>h['mm'][1]
  assert all(v>0 for v in h['others'].values())
  assert a['lo']<=a['step']<=a['hi']<=r['until']
  assert abs(a['gapMm'])<.002
  for h in (a,r['trial']):
   if h['kind']!='hit':continue
   assert h['applied'] and h['closing']>0 and h['sweep']>0
   near(h['time'],h['step']/120)
   near(norm(h['normal']),1)
   if h is a:near(dist(h['centre'],h['point']),.110,2e-6)
   else:
    # The stored trial centre is evaluated on physical free flight. The
    # swept-point constraint belongs to its affine subinterval. Check both.
    assert flight['summary'][label]['largestChordMm']<.00001
    direct=1000*(dist(h['centre'],h['point'])-.110)
    if abs(direct)>.002:
     issue=next(i for i in flight['issues'] if i['group']==label and i['name']==r['name'])
     near(direct,issue['actualMm'])
     assert issue['first']<issue['trial']<issue['bounceStep']<issue['last']
   near(dot(h['normal'],h['velocity'])-dot(h['normal'],h['incoming']),h['closing'])
   assert h['centre'][2]>=.110-1e-10
   if h['ground']:near(h['centre'][2],.110)
 for key,predicted,observed in [('baseline','old','measured'),('result','trial','actual')]:
  b=r[key]
  if b['code']!='same':continue
  h=r[predicted]
  near(b['timeMs'],1000*abs(a['time']-h['time']))
  near(b['absMm'],abs(r[observed]['gapMm']))
  near(b['normalDeg'],angle(a['normal'],h['normal']),.000003)
  near(b['exitDeg'],angle(a['exit'],h['exit']),.000003)
  near(b['materialMps'],dist(a['velocity'],h['velocity']))
  near(b['closingMps'],abs(a['closing']-h['closing']))
 if 'breakdown' in r:
  b=r['breakdown']
  near(b['skin'],b['initial']+sum(b['mm'].values()))
  near(b['skin'],r['measured']['gapMm'])
  if 'reportedMm' in r:near(b['skin'],r['reportedMm'])
def reason(r):return r['first'].get('reason')
def correct(v):return v in ('clear','same')
def paired(r):return r['baseline']['code']==r['result']['code']=='same'
def decided(r):return r['first']['kind'] in ('clear','hit')
def interior(r):
 x=r.get('endpointsMm')
 return bool(x and all(v!=None and v>0 for v in x))
keys=['absMm','timeMs','normalDeg','closingMps','exitDeg','materialMps']
def describe(data):
 live=[r for r in data if decided(r)]
 hit=[r for r in live if r['first']['kind']=='hit']
 pair=[r for r in live if paired(r)]
 flags=lambda k:Counter(r[k]['code'] for r in live)
 approved=lambda k:sum(1 for r in live if r[k].get('absMm',1e12)<=2)
 metrics={}
 for k in keys:
  d={'old':stats(r['baseline'][k] for r in pair),'new':stats(r['result'][k] for r in pair)}
  d['better']=sum(r['baseline'][k]-r['result'][k]>1e-7 for r in pair)
  d['worse']=sum(r['result'][k]-r['baseline'][k]>1e-7 for r in pair)
  metrics[k]=d
 gains=[r['name'] for r in live if not correct(r['baseline']['code']) and correct(r['result']['code'])]
 losses=[r['name'] for r in live if correct(r['baseline']['code']) and not correct(r['result']['code'])]
 values=[r['breakdown'] for r in live if 'breakdown' in r]
 parts={}
 if values:
  for k in values[0]['mm']:
   parts[k]={'abs':stats(abs(r['mm'][k]) for r in values),'signed':stats(r['mm'][k] for r in values)}
  for k in ['initial','closureMm','axisGram','ankleToGoalMm','markerToFittedMm','orientationMm']:
   parts[k]=stats(abs(r[k]) for r in values)
 residual=[r['verification']['delta'] for r in data if 'delta' in r['verification']]
 fine={k:stats(v[k] for v in residual) for k in ['timeUs','normalDeg','materialMps','closingMps']}
 firsts=[r['first'] for r in hit]
 result={'n':len(data),'decided':len(live),'excluded':Counter(reason(r) for r in data if not decided(r)),
  'hit':len(hit),'clear':len(live)-len(hit),'paired':len(pair),'old':flags('baseline'),'new':flags('result'),
  'oldWithin2':approved('baseline'),'newWithin2':approved('result'),'gains':gains,'losses':losses,
  'gainDraws':len(set(n.split('-')[0] for n in gains)),'metrics':metrics,'terms':parts,
  'regions':Counter(h['region'] for h in firsts),'air':sum(not h['ground'] for h in firsts),
  'insideKeys':sum(interior(r) for r in hit),'insideMissed':sum(interior(r) and r['baseline']['code']=='miss' for r in hit),
  'allPredictionMm':stats(r['result'].get('surfaceMm') for r in live),
  'allOldMm':stats(r['baseline'].get('surfaceMm') for r in live),
  'directSigns':len(firsts),'refinedCount':sum('finer' in r['verification'] for r in data),'finer':fine,
  'sweepMps':stats(h['sweep'] for h in firsts),'incidentClosingMps':stats(h['closing'] for h in firsts),
  'departureMps':stats(norm(h['exit']) for h in firsts),
  'negativeVerticalExitOnGround':sum(h['ground'] and h['exit'][2]<0 for h in firsts),
  'postBodyPredictions':sum(r['first']['kind']=='other' and r['trial']['kind']=='hit' for r in data),
  'noContactNearestMm':stats(min([o['nearMm'] for o in r['other'] if 'nearMm' in o],default=None)
      for r in live if r['first']['kind']=='clear'),
  'capturedBeforeOld':sum(r['first']['step']<r['old']['step'] for r in pair),
  'counterfactualAfterOld':sum(r['first']['step']>r['old']['step'] for r in pair)}
 return result
groups={k:load(k) for k in ['material','validation','broad','fresh','transfer','middle','reserve','feet','stride','tracks','supplied']}
for label,rows in groups.items():
 for r in rows:check(r)
 for metric in ['timeMs','absMm','normalDeg','materialMps','closingMps','exitDeg']:
  packed=jsonfile(F/(label+'.json'))['all']['metrics'][metric]
  for which,key in [('old','baseline'),('candidate','result')]:
   values=stats(r[key][metric] for r in rows if paired(r))
   for stat in ('median','p90','max'):near(values[stat],packed[which][stat])
historical=groups['validation']+groups['broad']
credit=[r for r in historical if r.get('reportedMm') is not None]
assert len(credit)==44 and len(historical)==256
assert all(r['anatomy']==dict(Left=1856,Right=1856,body=22124) for r in historical)
assert all(r['first']['kind']=='hit' for r in credit)
assert len(set(r['name'].split('-')[0] for r in historical))==64
for a,b in zip(groups['transfer'],groups['middle']):
 for k in ['name','start','release','players','trial','old']: assert a[k]==b[k],(a['name'],k)
for k in range(0,200,2):
 a,b=groups['fresh'][k:k+2]
 assert a['release']==b['release'] and a['start']['key']==b['start']['key']
for label,start,n in [('fresh',9881500,200),('transfer',9881800,100),('reserve',9881900,300)]:
 assert len(groups[label])==n and Counter(int(r['name'].split('-')[0]) for r in groups[label])==Counter({k:n//100 for k in range(start,start+100)})
for base,other in zip(groups['feet'],groups['stride']):
 assert base['old']==other['old'] and base['release']==other['release']
# A replay of these two live rows must also agree with the corresponding complete cohort files.
live=jsonfile(F/'live.json')
for record in live['results']:
 arm='active' if record['summary']['key']=='original' else 'opposite'
 r=next(r for r in groups['material'] if r['name']=='9868503-Right-'+arm)
 assert r['trial']==record['candidate'] and r['first']==record['surface'] and r['old']==record['original']
 assert record['summary']['ordered']=='same first boot'
witness=jsonfile(F/'witness.json')
assert witness['summary']['n']==252 and len(witness['rows'])==28
summary={**groups,'historical':historical,'credit':credit,'uncredited':[r for r in historical if r not in credit],
 'dev-archive':[r for r in groups['material'] if r['group']=='archive'],
 'held-primary':groups['fresh']+groups['transfer']}
for g in ('active','passive','stride','wide','fixedStride','fixed'):
 summary['fresh-'+g]=[r for r in groups['fresh'] if r['group']==g]
for g in ('side-left','side-right','walk','sprint','idle'):
 summary['motion-'+g]=[r for r in groups['transfer'] if r['group']==g]
for grade in range(4):summary['grade-'+str(grade)]=[r for r in groups['transfer'] if r['start']['grade']==grade]
for g in ('edge','behind','oblique'):
 summary['reserve-'+g]=[r for r in groups['reserve'] if r['group']==g]
report={k:describe(data) for k,data in summary.items()}
for n in ['historical','credit','fresh','transfer','middle','reserve','material']:
 v=report[n]
 print(n,v['n'],v['decided'],v['hit'],v['old'],v['new'],'in 2 mm',v['oldWithin2'],v['newWithin2'],
       'gains',len(v['gains']),'losses',len(v['losses']),'refined',v['refinedCount'])
assert all(len(a['verification'])>0 for a in sum(groups.values(),[]))
report['freshPairs']={'decidedArmsPerDraw':Counter(sum(decided(r) for r in groups['fresh'][i:i+2]) for i in range(0,200,2))}
def compact(row,keys):
 return {key:row.get(key) for key in keys}
def rowset(group,data):
 for r in data:
  a=r['first'];b=r['old'] or {};c=r['trial']
  valid=decided(r)
  lo=[(o['nearMm'],o.get('nearStep'),o.get('nearName')) for o in r['other'] if 'nearMm' in o]
  lo=min(lo,default=(None,None,None))
  label='not scored' if not valid else 'gain' if not correct(r['baseline']['code']) and correct(r['result']['code']) else 'loss' if correct(r['baseline']['code']) and not correct(r['result']['code']) else 'retained'
  row=dict(cohort=group,case=r['name'],group=r['group'],releaseKey=(r.get('start') or {}).get('offset',0),
   actors=len(r['players']),oldStatus=r['baseline']['code'],newStatus=r['result']['code'],vsOld=label,
   oldName=b.get('name'),oldPart=b.get('part'),oldS=b.get('time'),oldMm=r['baseline'].get('surfaceMm'),
   reference=a['kind'],referenceName=a.get('name'),region=a.get('region'),referenceS=a.get('time'),
   step=a.get('step'),tick=a.get('tick'),substep=a.get('substep'),fraction=a.get('fraction'),face=a.get('face'),
   lower=a.get('lo'),upper=a.get('hi'),clearNearestMm=lo[0],nearStep=lo[1],nearName=lo[2],
   candidate=c['kind'],newName=c.get('name'),newS=c.get('time'),newMm=r['result'].get('surfaceMm'),
   verified=bool(valid and r['verification']['confirmed']),finer='finer' in r['verification'],reason=reason(r),
   nearKey0=(r.get('endpointsMm') or [None,None])[0],nearKey1=(r.get('endpointsMm') or [None,None])[1],
   interior=interior(r),ground=a.get('ground'),soleLowMm=a.get('lowMm'),ballCentreZ=(a.get('centre') or [None]*3)[2],
   sweptClosing=a.get('sweep'),incidentClosing=a.get('closing'),newSweep=c.get('sweep'),newClosing=c.get('closing'),
   oldEvents=len(r['oldEvents']),oldMissA=(r.get('originalMiss') or [None,None])[0],oldMissB=(r.get('originalMiss') or [None,None])[1])
  for name,h in [('old',b),('measured',a),('new',c)]:
   for field in ('normal','velocity','exit'):
    for k,v in zip('XYZ',h.get(field) or [None,None,None]):row[name+'_'+field+k]=v
  for k in keys:
   row['old_'+k]=r['baseline'].get(k)
   row['new_'+k]=r['result'].get(k)
  yield row
events=[r for key,rows in groups.items() for r in rowset(key,rows)]
failures=[r for r in events if r['vsOld'] in ('gain','loss','not scored') or (r['newMm']!=None and abs(r['newMm'])>2) or
  (r['newStatus']=='same' and r['oldStatus']=='same' and any(r['new_'+k]-r['old_'+k]>1e-7 for k in keys))]
terms=[]
for cohort,rows in groups.items():
 for r in rows:
  if 'breakdown' not in r:continue
  t=r['breakdown']
  terms.append(dict(cohort=cohort,case=r['name'],oldStatus=r['baseline']['code'],**t['mm'],
   **{k:v for k,v in t.items() if k!='mm'}))
misses=[]
for r in historical:
 for i,m in enumerate(r['originalMiss']):
  if not m:continue
  p=r['players'][i]
  assert p['launch']>=0
  f=r['first'];o=r['old'] or {}
  status='unsupported' if not decided(r) else 'no incoming hit' if f['kind']=='clear' else 'this actor first' if f['name'].split('/')[0]==p['id'] else 'other actor first'
  misses.append(dict(case=r['name'],id=p['id'],requested=p['side'],arm=p['arm'],at=p['launch'],
    oldFirst=o.get('name'),oldEvents=len(r['oldEvents']),incomingFirst=f.get('name'),incomingStatus=status,
    candidateFirst=r['trial'].get('name'),reason=reason(r)))
report['missLedger']=dict(actorRows=len(misses),cases=len(set(v['case'] for v in misses)),result=Counter(v['incomingStatus'] for v in misses))
print('miss ledger',report['missLedger'],'fresh pairs',report['freshPairs'])
for label in ['credit','historical','held-primary','reserve','material']:
 h=report[label]
 print(label,'first',h['regions'],'air',h['air'],'before ground exit',h['negativeVerticalExitOnGround'],
   'old earlier',h['counterfactualAfterOld'],'new earlier',h['capturedBeforeOld'],'interior',h['insideKeys'],
   'worst mm',h['allPredictionMm'],'old',h['allOldMm'])
write('totals.json',report)
table('events.csv',events)
table('exceptions.csv',failures)
table('mechanisms.csv',terms)
table('misses.csv',misses)
