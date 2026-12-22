"""Account for every reciprocal instruction, including negative evidence."""
from pathlib import Path
import sys, json, gzip, copy, statistics
from importlib.util import spec_from_file_location,module_from_spec
import value
from factors import H,read,BASE
p=Path(__file__).resolve().parent
for f,h in {
 'value.py':'7a7b19ee0a2d2b07c415db6d3eaad5dc49062219a520897d73ddfcaf87cf62b2',
 'one-value.mjs':'e4e99bd1901996228ff4d25602b281ed05ab22b9bdcf34ffbe35e011a8f3cd0c',
 'values-plan.md':'2d497529163e0a04808b5bf24cac41674c7847a43ed9151236cc7ddc5395d044',
 'factor-score.py':'a877e225a27f03cc7ee3364e4f4ec1b650c2896a7d7d7e09bae30a15c17552fe',
 'factors.py':'be3c83f63e5a9ffc892564599e9d6377a8b10710d39587af3003af70ded51d2c',
 'factors.mjs':'a88bc74c0d25cfd93d1fcb6a4eb84fbea593f74a1dd3088862b61ddfe51b0857',
 'match-check.mjs':'ebb57fa8b101568fb1fb3b540389e55a229e6227f2ce4604659081c996c08ab2',
 'cross-score.py':'093a8a5becbdf3ac1aac69c71194b5892f1ce8576dd9e8943508396e29cb86e3',
 'retention.py':'f510c69629ef71b3f889455df69dd7f403b59376204bb40f9990b47067b7732c'}.items():
 assert H((p/f).read_bytes())==h,f
spec=spec_from_file_location('panel',p/'factor-score.py')
panel=module_from_spec(spec);spec.loader.exec_module(panel)
fields=dict(zip('WLPDS',('width','line','press','direct','support')))
def load(s,m):
 if len(m)==3:return panel.verified(m,s)
 d=p/'factor'/m/str(s)
 a=read(d/'passed.json');t=read(d/'summary.json');f=read(d/'fixture.json');x=read(d/'extra.json')
 assert (a['mode'],a['seed'],a['base'],a['node'])==(m,s,BASE,'v24.13.0')
 assert a['patch']==H((p.parent/'Joint.patch').read_bytes())=='9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
 assert a['source']==H(value.source().encode()) and a['runner']==H((p/'value.py').read_bytes())
 for k,h in a['hashes'].items():assert h==H((d/k).read_bytes())
 assert x['samples']==108001 and x['boundary']==1
 b=gzip.decompress((d/'events.json.gz').read_bytes())
 assert H(b)==t['eventHash'] and H((d/'changes.json').read_bytes())==t['coachHash']
 assert t['seed']==s and t['mode']==m and t['tick']==108000
 ev=json.loads(b);assert len(ev)==t['events']
 return ev,t,a,f
def negative():
 ev,t,a,f=load(83167,'000Z')
 ref=p/'full'/'joint'/'83167'
 z=read(ref/'summary.json')
 assert all(t[k]==z[k] for k in ('eventHash','coachHash','finalHash','counts','score'))
 assert a['comparison']=='joint' and a['path']==H(gzip.decompress((ref/'paths.json.gz').read_bytes()))
 g=p/'factor'/'000Z'/'83167'
 assert read(g/'extra.json')['frameHash']==read(ref/'extra.json')['frameHash']
 return dict(events=len(ev),frame=read(g/'extra.json')['frameHash'],path=a['path'],final=t['finalHash'],coach=t['coachHash'])
def by_seed(s,arms):
 out={};inputs={};starts={}
 for m in arms:
  ev,t,a,f=load(s,m)
  assert f['seed']==s
  out[m]=panel.analyze(m,s,ev,t)
  inputs[m]=f
  assert starts.setdefault(m[0],a['start'])==a['start']
  assert f['teams'][0]['plan']['width'] in [1,1.04]
  assert set(f['teams'][0]['plan'])=={'roles',*fields.values()}
  if len(m)==4:
   changed=fields[m[3]];copy_f=copy.deepcopy(f)
   teams=copy_f['teams'];x,y=teams[0]['plan'],teams[1]['plan']
   assert x[changed]!=y[changed]
   x[changed],y[changed]=y[changed],x[changed]
   assert copy_f==inputs[m[:3]],(m,s)
 for first in ('00','11'):
  if first+'0' not in inputs:continue
  q=copy.deepcopy(inputs[first+'0'])
  for k,raw in zip(fields.values(),[(1.04,1),(1,3),(.64,.86),(.32,.65),(1,0)]):
   x,y=(t['plan'] for t in q['teams'])
   assert (x[k],y[k])==raw
   x[k],y[k]=y[k],x[k]
  assert q==inputs[first+'1']
 if '000' in inputs:
  q=copy.deepcopy(inputs['000'])
  x,y=(t['plan'] for t in q['teams'])
  x['roles'],y['roles']=y['roles'],x['roles']
  assert q==inputs['110'] and starts['0']!=starts['1']
 return out
def delta(rows,arm0,arm1):
 def difference(x):return x[0]-x[1]
 def summed(m,k):return [sum(x[m]['metrics'][k][i] for x in rows.values()) for i in (0,1)]
 counts={k:[summed(arm0,k),summed(arm1,k)] for k in panel.stats}
 changes={k:[difference(x[arm1]['metrics'][k])-difference(x[arm0]['metrics'][k]) for x in rows.values()] for k in panel.stats}
 both=sum(x>0 and y>0 for x,y in zip(changes['shoot'],changes['boxStrikes']))
 return dict(pair=[arm0,arm1],both=both,homeLeads=sum(difference(x[arm1]['metrics']['shoot'])>0 for x in rows.values()),counts=counts,change=changes,rank=[both,statistics.median(changes['shoot']),statistics.median(changes['boxStrikes'])])
def report(result):
 for k,a in result['effects'].items():
  print(k,a['rank'],a['change']['shoot'],a['change']['boxStrikes'],a['counts']['shoot'],'home leads',a['homeLeads'])
 print('choice',result['choice'])
def main():
 control=negative()
 if '--control' in sys.argv:
  print('Control OK',control['events'],control['frame']);return
 if '--confirm' in sys.argv:
  initial=read(p/'values-result.json')
  assert initial['group'] and initial['choice'] and initial['control']==control
  k=initial['choice'];arms=['110','111','110'+k,'111'+k]
  rows={str(s):by_seed(s,arms) for s in range(9898104,9898108)}
  eff={'off':delta(rows,'110','110'+k),'on':delta(rows,'111'+k,'111')}
  out=dict(control=control,raw=rows,choice=k,effects=eff,repeatable=all(x['both']>=3 for x in eff.values()))
  dest=p/'values-confirm.json'
 else:
  arms=['000','001','110','111']+['000'+k for k in fields]
  rows={str(s):by_seed(s,arms) for s in range(9898100,9898104 if '--pilot' not in sys.argv else 9898101)}
  eff={'normal':delta(rows,'000','001'),'reversed':delta(rows,'110','111')}
  eff.update({k:delta(rows,'000','000'+k) for k in fields})
  k=max(fields,key=lambda j:eff[j]['rank'])
  out=dict(control=control,raw=rows,choice=k if eff[k]['both']>=3 else None,effects=eff,group=eff['normal']['both']==eff['reversed']['both']==4)
  dest=p/'values-result.json'
 report(out)
 if '--pilot' in sys.argv:return
 if '--save' in sys.argv:
  with dest.open('x') as f:json.dump(out,f,indent=1)
 else:assert read(dest)==out
if __name__=='__main__':main()
