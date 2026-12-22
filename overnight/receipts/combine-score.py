"""Compare exact paired inputs, keeping first event differences disaggregated."""
from pathlib import Path
from collections import Counter
import json,hashlib,sys
p=Path(__file__).resolve().parent
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def get(f):return json.loads(f.read_text())
def rows(name,panel):
 data={}
 src=set()
 for mode in ('base','flip','swap'):
  if panel=='old' and name in ('reference','line'):
   prefix='ref' if name=='reference' else name
   for seed in range(9877000,9877012):data[(mode,seed)]=get(p/f'sensitivity-{prefix}-{mode}-{seed}.json')
  else:
   for batch in ('ab' if panel=='old' else 'cd'):
    x=get(p/f'paired/{name}-{mode}-{batch}.json')
    assert x['code']==sha(p/'line-sample.mjs') and x['script']==sha(p/'combine-sample.py') and x['manifest']==sha(p/f'full-{name}.json')
    assert len(x['rows'])==6
    src.add(x['source'])
    for q in x['rows']:
     assert q['program']==x['test'] and q['mode']==mode and q['set']==name
     assert (mode,q['seed']) not in data
     data[(mode,q['seed'])]=q
 if src:assert len(src)==1
 assert len(data)==36
 for key,q in data.items():
  assert q['complete'] and [r['dt'] for r in q['rows']]==[41e-9,-41e-9,1e-5,1e-3]
  assert all(abs(r['dt'])-1e-13<=r['applied']<=abs(r['dt'])+1e-13 for r in q['rows'])
 return data
def category(r):
 e=r['event']
 if e['code']!='identity':return e['code']
 x,y=e['original'].split('/'),e['other'].split('/')
 if x[1]!=y[1]:return 'different actor'
 if x[0]!=y[0]:return 'different impact type'
 assert x[2]!=y[2]
 return 'different action only'
def scores(d,selection):
 rows=[(seed,role,r) for (role,seed),q in d.items() for r in q['rows'] if r['dt'] in selection]
 info=dict(n=len(rows))
 for key in ['targetCm','action','ballM','bodyM','ballCm','bodyCm']:
  info[key]=sum(r.get(key) is not None for _,_,r in rows)
 info['firstDifference']=dict(Counter(category(r) for _,_,r in rows))
 info['seedsWithDifferentTouchSequence']=sorted(set(s for s,role,r in rows if category(r) not in ('same','censored')))
 info['examples']=[dict(seed=s,role=role,dt=r['dt'],change=category(r),detail=r['event'],target=r.get('targetCm')) for s,role,r in rows if category(r)!='same']
 return info
def date(d):return d['nudge']['tick'],d['nudge']['last']['player']
def run():
 result={}
 for label,names in [('old',['reference','line','pair','joint']),('fresh',['reference','joint'])]:
  table=result[label]={}
  base=rows('reference',label)
  for name in names:
   a=rows(name,label)
   assert a.keys()==base.keys()
   detail=dict(sameRelease=sum(date(a[k])==date(base[k]) for k in a),
     sameIncident=sum(a[k]['nudge']==base[k]['nudge'] for k in a))
   for g,sel in [('small',[41e-9,-41e-9,1e-5]),('control',[.001]),('nm',[41e-9,-41e-9]),('um',[1e-5])]:
    detail[g]=scores(a,sel)
   table[name]=detail
   t=detail['small']
   print(label,name,'same release',detail['sameRelease'],'same entire input',detail['sameIncident'],'target, action, body, ball',*[t[k] for k in ('targetCm','action','bodyM','ballM')],t['firstDifference'],'1 mm target >1 cm',detail['control']['targetCm'])
  for c in ('small','control'):
   ends=['targetCm','bodyM','ballM','action']
   def getlist(name):return {(z,r['dt']):r for z,q in rows(name,label).items() for r in q['rows'] if (r['dt']==.001)==(c=='control')}
   a=getlist('reference');b=getlist('joint');assert a.keys()==b.keys()
   for end in ends+['matchEvent']:
    flag=lambda r:category(r) not in ('same','censored') if end=='matchEvent' else r.get(end) is not None
    table.setdefault('paired',{}).setdefault(c,{})[end]=dict(Counter(('1' if flag(q) else '0')+('1' if flag(b[k]) else '0') for k,q in a.items()))
 return result
if __name__=='__main__':
 x=run()
 f=p/'paired'/'results.json'
 if '--save' in sys.argv:
  with f.open('x') as out:json.dump(x,out,indent=1)
 else:assert x==get(f)
