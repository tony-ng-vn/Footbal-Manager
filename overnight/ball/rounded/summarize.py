"""Summarize the frozen trial receipts. Parse identical repeats only once."""
from pathlib import Path
import sys,json,gzip,hashlib,math
p=Path(__file__).parent
def get(s):
 f=p/(s+'.json')
 if f.is_file():return json.loads(f.read_bytes())
 with gzip.open(str(f)+'.gz') as stream:return json.load(stream)
def save(k,x): (p/(k+'.json')).write_text(json.dumps(x,indent=2,allow_nan=False)+'\n')
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def sumkeys(a,keys):return {k:sum(r[k] for r in a)for k in keys.split()}
def summarize(a,keys):
 d=dict(n=len(a),**sumkeys(a,keys))
 for k in ['maxExcess','maxMismatch','peakOffset','maxOffset','maxSpeed']:
  if k in a[0]:d[k]=max(t[k]for t in a)
 d['rawPeak']=max(t['peak']['peak']for t in a)
 d['guard']=sum('err'in t for t in a)
 return d
def classify(a):
 d=summarize(a,'raw groups powered high early highEarly preload unjustified nonclosing pulls repeat wrongNormal severe')
 d.update(minGap=min(t['min']for t in a),worst=min(a,key=lambda t:t['min'])['key'],violating=sum(t['severe']>0 for t in a),
          heldHalf=sum(t.get('heldHalf',0)>1 for t in a),heldEnd=sum(t.get('heldEnd',0)>0 for t in a),same=sum(t['same']for t in a))
 d['maxReleaseDelay']=max((t['releaseTime']for t in a if t['releaseTime']is not None),default=None)
 return d
def checks(paths):
 return {k:sha(q)for k,q in paths.items()}
s={}
for panel in ['air','weak']:
 info=get('fresh-'+panel+'-summary')['families']
 s[panel]={}
 for name in next(iter(info.values())):
  a=[r[name]for r in info.values()]
  keys='n touch strike wrong none newEarly newLate changed manual spend' if panel=='weak' else 'n hit touch strike false miss early late pulls verify wrongNormal arcErr spent'
  r=sumkeys(a,keys);r['maxDt']=max(t['maxDt'if panel=='weak'else 'timing']for t in a)
  r['correct']=r['n']-r.get('false',0)-r.get('miss',0)-r.get('wrong',0)
  r['classes']={k:v[name]for k,v in info.items()}
  s[panel][name]=r
  if name in ['stock','flat','catch','unified']:print(panel,name,r['correct'],r['n'],'touch+strike',r['touch'],r['strike'],'false or changed',r.get('false',r.get('changed')),'miss',r.get('miss'),'dt',r['maxDt'])
a=get('fresh-edges')
s['edges']={}
for name in ['stock','flat','cylinder','unified']:
 b=[t for t in a if t['name']==name]
 s['edges'][name]={}
 for case in ('line','post','phase','all'):
  c=[t for t in b if case=='all'or t['type']==case]
  d=sumkeys(c,'hit wrong timeError raw')
  d.update(n=len(c),early=sum(t['summary']['early']for t in c),pulls=sum(t['summary']['pulls']for t in c),
   maxDelta=max(abs(t['dt']or 0)for t in c),maxPhaseChange=max(abs(t['phaseShift']or 0)for t in c),
   errors=sum('err'in t for t in c))
  s['edges'][name][case]=d
s['signals']=get('fresh-signals')
s['transfer']={}
for space in (0,.001,.12):
 pool=[r for r in get('fresh-transfer') if r['space']==space]
 s['transfer'][space]={}
 for name in ('stock','flat','cylinder','unified'):
  data=[x for r in pool for x in r['measures'] if x['name']==name]
  s['transfer'][space][name]={**sumkeys(data,'loads valid held'),'n':len(data),'maxLoss':max(x['loss'] for x in data)}
s['drop']={}
for name in ('stock','flat','cylinder','unified'):
 r=[t for t in get('fresh-support-summary')if t['name']==name]
 landing=[t for t in r if t['mode']=='landing']
 s['drop'][name]=dict(n=len(r),landings=len(landing),settled=sum(t['held']for t in landing),badRelease=sum(t['wrongRelease']for t in r),
   errors=sum('err'in t for t in r),invalidTransfers=sum(t['unsupported']for t in r),missedRim=sum(t['missedRing']for t in r))
s['pressure']={}
a=get('fresh-p1-pressure-summary')+get('fresh-p2-pressure-summary')
for name in ('stock','flat','unified'):
 b=[t for t in a if t['name']==name and t['type']!='pinch']
 d=summarize(b,'raw groups high early highEarly preload unjustified nonclosing pulls repeat wrongNormal retained after')
 d.update(minRetained=min(t['minRetained']for t in b),minSweep=min(t['minSweepGap']for t in b),pressed=sum(min(t['final'])<=.002 for t in b),
  order=sum(t['canon']!=next(o for o in b if not o['reverse']and o['type']=='two'and o['seed']==t['seed']and t['sign']==o['sign'])['canon'] for t in b if t['reverse']))
 h=[t for t in a if t['name']==name and t['type']=='pinch']
 d['pinch']={**sumkeys(h,'raw preload pulls'),'n':len(h),'guard':sum('err'in t for t in h)}
 s['pressure'][name]=d
 print('pressure',name,len(b),d['raw'],d['early'],d['preload'],d['minRetained'],d['minSweep'],d['after'],d['pressed'])
s['motor']={}
a=[]
for i in ['1','2']:
 left=get('fresh-m'+i+'-motor');right=get('fresh-g'+i+'-motor')
 assert [t for t in left if t['name']=='stock']==[t for t in right if t['name']=='stock']
 a+=left+[t for t in right if t['name']!='stock']
for name in ['stock','cylinder','precise','catch','unified']:
 b=[t for t in a if t['name']==name]
 d=classify(b)
 d['byKind']={k:classify([t for t in b if t['kind']==k])for k in sorted(set(t['kind']for t in b))}
 d['order']=d['mirror']=0
 for i in ['1','2']:
  f='fresh-'+('g' if name in ['cylinder','precise']else 'm')+i+'-'+name+'-order'
  checks=get(f);d['order']+=len(checks['orders']);d['mirror']+=len(checks['mirrors'])
 d['powerChange']=[]
 for r in b:
  other=next(t for t in a if t['name']=='stock'and t['key']==r['key'])
  assert r['start']==other['start']
  if r['powered']!=other['powered']:d['powerChange'].append([r['key'],other['powered'],r['powered']])
 s['motor'][name]=d
 print('motor',name,'n/raw/kicks/early/preload/violate/pull',d['n'],d['raw'],d['powered'],d['early'],d['preload'],d['severe'],d['pulls'],'peak/min/held',d['rawPeak'],d['minGap'],d['heldEnd'],'changed kicks',len(d['powerChange']))
s['fixed']=get('qualified-burst')['fixed']
s['burst']=[]
for r in get('qualified-burst')['windows']:
 s['burst'].append({k:r[k]for k in ['name','prefix','input','ground','maxZ','summary','episodes','impulseNs','workJ','changeJ','early']})
s['live']=[];signatures=[]
for i in ['0','1','2']:
 x=get('fresh-l'+i+'-live');y=get('clean-l'+i+'-live')
 for r,other in zip(x,y,strict=True):
  assert r['name']==other['name']and r['seed']==other['seed']
  assert r['sampleHash']==other['sampleHash']and r['eventHash']==other['eventHash']
  signatures.append([r['seed'],r['name'],r['sampleHash'],r['eventHash']])
  s['live'].append({k:r[k]for k in ['name','seed','flip','summary','eventClasses','matchToStock','sameOrder','delta','changeKinds','passiveMismatch','maxSpin']})
s['signatures']=signatures
s['direct']=get('fresh-direct')
save('validation',s)
same={}
for a in sorted(p.glob('replay-*')):
 b=p/a.name.replace('replay-','fresh-',1)
 if b.is_file():
  assert sha(a)==sha(b),[a,b]
  same[b.name]=sha(b)
if same:
 assert len(same)==48
 save('reproduced',same)
else:
 same=get('reproduced')
 assert all(sha(p/f)==digest for f,digest in same.items())
print('identical repeat files',len(same),'uninstrumented signatures',len(signatures),'direct',len(s['direct']))
