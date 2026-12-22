"""Check match versions, exact inputs and the 2^3 matched comparisons."""
from pathlib import Path
import json, sys, gzip, hashlib, itertools, statistics, collections
from importlib.util import spec_from_file_location,module_from_spec
from factors import source,H,BASE,read
from retention import SEEDS
p=Path(__file__).resolve().parent
spec=spec_from_file_location('compare',p/'cross-score.py')
compare=module_from_spec(spec);spec.loader.exec_module(compare)
modes=[''.join(q) for q in itertools.product('01',repeat=3)]
stats=['shoot','goals','boxStrikes','mateIntoThird','mateIntoBox','openPass','openMate','first:opp','pass','boxVisits','boxRuns','max15','early','late','shotOpp100']
def verified(mode,seed):
 d=p/'factor'/mode/str(seed)
 info=read(d/'passed.json')
 assert (info['mode'],info['seed'],info['base'],info['node'])==(mode,seed,BASE,'v24.13.0')
 assert info['patch']==H((p.parent/'Joint.patch').read_bytes())
 assert info['source']==H(source().encode()) and info['runner']==H((p/'factors.py').read_bytes())
 for k,v in info['hashes'].items():assert v==H((d/k).read_bytes())
 b=gzip.decompress((d/'events.json.gz').read_bytes());s=read(d/'summary.json')
 t=read(d/'extra.json');assert t['samples']==108001 and t['boundary']==1
 assert H(b)==s['eventHash'] and H((d/'changes.json').read_bytes())==s['coachHash']
 assert s['seed']==seed and s['mode']==mode and s['tick']==108000
 ev=json.loads(b);assert len(ev)==s['events']
 return ev,s,info,read(d/'fixture.json')
def identity(f):
 return {**f,'teams':[{k:v for k,v in t.items() if k!='plan'} for t in f['teams']]}
def factor(f):
 plans=[t['plan'] for t in f['teams']]
 return [[[(r['number'],r['home']) for r in a['roles']] for a in plans],
         [[(r['number'],r['duty'],r['attack'],r['defend']) for r in a['roles']] for a in plans],
         [{k:v for k,v in a.items() if k!='roles'} for a in plans]]
def visits(events,summary):
 # Coalesce successive contacts in the opposing box. A visit ends at the
 # first touch outside that box, a dead ball or a 4 s gap. Keep defenders'
 # own contacts inside it in the same visit, without awarding possession.
 status={0:[],1:[]};last=None;side=None;end=1
 for e in events:
  if e['kind']=='control':continue
  if e['kind'] not in ('touch','strike'):
   if e['kind']=='restart' and e['restart']=='kickoff' and e['time']==2700:end=-1
   last=None;side=None;continue
  x=e['position']['x']*end;y=e['position']['y']
  now=(0 if x>0 else 1) if abs(x)>=36 and abs(y)<=20.16 else None
  t=e['time']
  if now!=side or last is None or t-last>4:side=None
  last=t
  if now is None:continue
  if now==e['team'] and side!=now:
   status[now].append(t);side=now
 out=[]
 for i in [0,1]:
  a=status[i];b=collections.Counter(int(t//900) for t in a)
  out.append(dict(boxVisits=len(a),boxRuns=sum(t<2700 for t in a),max15=max(b.values(),default=0)))
 return out
def analyze(mode,seed,ev,s):
 x=compare.compute(ev,s,'base');v=visits(ev,s)
 for j in [0,1]:
  x['bySide'][j].update(v[j])
  assert x['bySide'][j]['pass']==sum(e['kind']=='strike' and e['action']=='pass' and e['team']==j for e in ev)
  assert x['bySide'][j]['shoot']==sum(e['kind']=='strike' and e['action']=='shoot' and e['team']==j for e in ev)
 out={key:[b[key] for b in x['bySide']] for key in stats}
 return {'event':s['eventHash'],'coach':s['coachHash'],'final':s['finalHash'],'metrics':out}
def full(seed):
 result={};roster=None;starts={};parts=[{} for _ in range(3)]
 for m in modes:
  if m in ['000','111']:
   ev,s=compare.game('joint',seed,'base' if m=='000' else 'swap')
   if seed==83167:
    e0,s0,a,f=verified('000n' if m=='000' else '111',seed)
    assert e0==ev and s0['eventHash']==s['eventHash'] and a['comparison']
    assert all(s0[q]==s[q] for q in ('finalHash','coachHash','score','counts'))
   else:f=None
  else:
   ev,s,a,f=verified(m,seed)
  if f is not None:
   roster=roster or identity(f)
   assert identity(f)==roster
   starts.setdefault(m[0],a['start'])
   assert a['start']==starts[m[0]]
   for i,q in enumerate(factor(f)):
    assert parts[i].setdefault(m[i],q)==q
  result[m]=analyze(m,seed,ev,s)
 for q in parts:assert q['0']==list(reversed(q['1'])) and q['0']!=q['1']
 assert starts['0']!=starts['1']
 assert len({r['event'] for r in result.values()})==8
 return result
def margin(a):
 return a[0]-a[1]
def compute(seeds):
 raw={str(s):full(s) for s in seeds}
 total={}
 for m in modes:
  total[m]={k:[sum(r[m]['metrics'][k][t] for r in raw.values()) for t in (0,1)] for k in stats}
  print(m,*[total[m][k] for k in ['shoot','goals','boxStrikes','mateIntoBox','boxVisits']])
 tests={}
 for key in stats:
  out=tests[key]={}
  for i,name in enumerate('KRV'):
   ref=[(m,m[:i]+'1'+m[i+1:]) for m in modes if m[i]=='0']
   def metric(r,m):return margin(r[m]['metrics'][key])
   d={s:[metric(r,b)-metric(r,a) for a,b in ref] for s,r in raw.items()}
   mean=[statistics.mean(u) for u in d.values()]
   flat=sum(d.values(),[])
   out[name]=dict(pairs=ref,bySeed=d,means=mean,mean=statistics.mean(mean),positive=sum(x>0 for x in flat),negative=sum(x<0 for x in flat),unchanged=flat.count(0))
   if key in ['shoot','boxStrikes']:print(key,name,mean,[out[name][f] for f in ['positive','unchanged','negative']])
 return dict(raw=raw,total=total,tests=tests)
if __name__=='__main__':
 if '--pilot' in sys.argv:
  compute(SEEDS[:2]);sys.exit()
 data=compute(SEEDS)
 out=p/'factor-report.json'
 if '--save' in sys.argv:
  with out.open('x') as f:json.dump(data,f,indent=1)
 else:assert read(out)==data
