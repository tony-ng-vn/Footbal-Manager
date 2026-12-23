from pathlib import Path
import json,sys
p=Path(__file__).resolve().parent
def read(path):return json.loads((p/path).read_text())
matches=[x for name in ['validation','confirmation'] for x in sorted((p/name).rglob('[0-9]*.json'))]
found=[]
for name in matches:
 m=read(name)
 for r in m['probes']['recovery']:
  if 'trial' not in r:continue
  if r.get('firstChanged')!=None and r['stock']['entry']!=None and r['firstChanged']/120-r['time'] < r['stock']['entry']:
   found.append(dict(seed=m['seed'],direction=m['direction'],**r))
print('before entry',[(r['seed'],r['direction'],r['id'],r['time'],r['stock']['entry'],r['trial']['entry'],r['stock']['moved'],r['firstChanged'],r.get("response",{}).get('cue')) for r in found])
a=read('signed.json')
for r in a['examples']:
 print(r['id'],r['at'],r['stock'].get('turn'),r['fixed'].get('firstChanged'),r['active'].get('firstChanged'),r['stock'].get('first'))
 if r['test']=='loss':
  print(r['stock']['loss'], r['stale']['loss'],r['response'])
for n in ['2201-home-5','2204-away-8']:
 x=read('focus8/'+n+'.json')
 print(n,x['stock']['turn'])
 for t in [0,19,39]:
  row=x['stock']['trace'][t]
  print(*[row[k] for k in ['tick','action','pointRate','demand','requested','achieved']])
for f in ['r1.json','r8.json','fresh.json']:
 x=read(f)
 print(f,x['summary'])
 if f!='r8.json':continue
 for a in x['routes']:
  if a['spec']['name'] in ['brake','left','threat','headOn','sprint','retreat']:
   print(a['spec']['name'],[[a[b][k] for k in ['five','gate','useful','chase','turn','lateError','overshoot']] for b in ['a','b']])
 print([r for r in x['touches'] if r['side']==-1 and r['drift']==0 and r['offset']==0 and r['pressed'] and r['cue']==24])
d=read('final-dev-summary.json')
print('dev',d['support'],d['passes']['overall'],d['defence']['stock'])
for k,v in d['speeds'].items():print(k,[(v[b]['back'],v[b]['eligible']) for b in ['stock','trial','live']],v['paired']['retained'],v['paired']['originalBack'])
for k in ['r8','fresh']:
 x=read('stress8.json' if k=='r8' else 'fresh-stress.json')
 print(k,x['stock'],x['results'][0]['total'])
print('orig',read('baseline.json').keys())
with (p/'changed-entries.json').open('x') as f:json.dump(found,f,indent=2)
