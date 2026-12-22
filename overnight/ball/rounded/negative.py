from pathlib import Path
import json,gzip,math
p=Path(__file__).parent
def read(f):
 path=p/(f+'.json')
 if path.is_file():return json.loads(path.read_text())
 with gzip.open(str(path)+'.gz') as f:return json.load(f)
def save(n,d):(p/(n+'.json')).write_text(json.dumps(d,indent=2)+'\n')
def flatten(a):return [(g,h)for g in a for h in g['loads']]
openings=[];neg=[];motors={};severe=[];extreme=[]
for f in ['dev','fresh-m1','fresh-m2','fresh-g1','fresh-g2']:
 raw=read(f+'-motor-raw')
 for x in raw:
  r=x['row'];name=r['name']
  if name=='stock' and f.startswith('fresh-g'):continue
  prefix='dev' if f=='dev'else 'fresh'
  key=r['key']
  stages=x['steps']
  for g,h in flatten(x['groups']):
   if h['gap']>1e-6 and h['prior']:
    rec=dict(label=prefix,key=key,name=name,step=h['step'],u=h['u'],id=h['id'],gap=h['gap'],size=h['size'],Jn=h['Jn'],W=h['W'],actual=h['actual'],afterOther=h['afterOther'],closing=h['closing'],kind=h['kind'],sim=h['simultaneous'])
    openings.append(rec)
    if name=='unified'and r['sign']==1 and not r['reverse']:
      neg.append(dict(category='prior',r=rec,g=g,earlier=[o for o in x['groups'] if o['step']==h['step'] and o['u']<h['u']]))
  if r['severe']:
   worst=min(stages,key=lambda t:min(t['gaps']))
   loc=worst['gaps'].index(min(worst['gaps']))
   offset=next((math.hypot(a[1],a[2])for a in worst['angles'] if a[0]==loc),0)
   severe.append(dict(name=name,key=key,j=worst['j'],count=r['severe'],gap=min(worst['gaps']),offset=offset,after=r['heldEnd'],kind=r['kind']))
   if name=='unified'and r['sign']==1 and not r['reverse']:
    neg.append(dict(category='ankle',r=severe[-1],state=worst,groups=[g for g in x['groups']if g['step']==worst['j']]))
  if name=='unified'and r['sign']==1 and not r['reverse']:
   seq=[(h['step'],h['id'],h['kind'])for g,h in flatten(x['groups'])]
   power=[(g['step'],h['id'],h['actual'],h['closing'],h['mismatch'])for g,h in flatten(x['groups'])if h['kind']=='strike']
   extreme.append(dict(prefix=prefix,key=key,power=power,open=seq[:5],peak=r['peak']['peak'],carry=r['heldHalf'],ret=r['heldEnd'],releasedAt=r['releaseTime']))
  motors[(name,key)]=dict(kinds=[(h['id'],h['kind'])for g,h in flatten(x['groups'])],peak=r['peak']['peak'],remain=r['heldEnd'])
for r in openings:
 same=[s for s in openings if s['name']=='stock'and s['id']==r['id']and s['step']==r['step']and s['key']==r['key']]
 r['stockGap']=same[0]['gap']if same else None
 r['stockNs']=same[0]['size']if same else None
for label in ['dev','fresh']:
 for n in ['stock','catch','cylinder','precise','unified']:
  a=[r for r in openings if r['name']==n and r['label']==label]
  if a:print(label,n,len(a),'other first',sum(t['stockGap']is None for t in a),'um',round(min(t['gap']for t in a)*1e6,4),round(max(t['gap']for t in a)*1e6,4),'Jmax',round(max(t['size']for t in a),5),'ids',a[0]['step'],a[0]['key'])
for n in ['stock','catch','cylinder','precise','unified']:
 a=[r for r in severe if r['name']==n]
 if a:print('worst',n,min(a,key=lambda t:t['gap']))
print('fresh held by kind')
for k,r in read('validation')['motor']['unified']['byKind'].items():
 print(k,'n',r['n'],'raw',r['raw'],'peak',r['rawPeak'],'end',r['heldEnd'],'held then',r['heldHalf'],'release',r['maxReleaseDelay'],'priors',r['preload'])
save('motor-evidence',dict(openings=openings,negative=neg,severe=severe,positive=extreme))
live=[]
for f in ['fresh-l0','fresh-l1','fresh-l2','anchor-check','flip-dev']:
 s=read(f+'-live')
 raw=read(f+'-live-raw')
 for r,record in zip(s,raw):
  game=record['events'];live.append(dict(seed=r['seed'],name=r['name'],hash=r['sampleHash'],same=r['sameOrder'],eventCount=len(game),steps=r['summary']['raw'],kicks=[(e['player'],e['time'])for e in game if e['kind']=='strike'],control=[(e.get('player'),e['time'],e['kind'])for e in game if e['kind']not in ['touch','strike']],sameTapeLabels=r['changeKinds'],early=r['summary']['early'],prior=r['summary']['preload'],high=r['summary']['high']))
  if f in ['fresh-l1','fresh-l2'] and r['name']in ['stock','unified','precise','catch']:
   print('live',r['seed'],r['name'],r['sampleHash'][:6],len(r['changeKinds']),[(e['player'],round(e['time'],3))for e in game if e['kind']=='strike'])
save('live-evidence',live)
