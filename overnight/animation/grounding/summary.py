from pathlib import Path
import json,os
G=Path(os.environ["G"])
def get(name): return json.loads((G/(name+".json")).read_text())
def small(x):
 if isinstance(x,float): return float(f'{x:.7g}')
 if isinstance(x,list): return [small(i) for i in x]
 if isinstance(x,dict): return {k:small(v) for k,v in x.items()}
 return x
dev=get('r4-dev')
for a,b in zip(dev,get('r3-bit'),strict=True):
 assert a['report'].pop('stanceChecks')==8800
 assert a==b
out={'repeat':True}
for name in ['r4-dev','r4-holdout']:
 data=get(name)
 assert all(d['report']['digests'][0]==d['report']['digests'][1] for d in data)
 windows=[r for d in data for r in d['results']]
 out[name]=dict(samples=sum(w['samples'] for w in windows),openings=len(data),events=sum(d['report']['events'] for d in data),checked=sum(d['report']['stanceChecks'] for d in data),windows=len(windows),maxDeltaMm=max(w['maxMarkerDeltaMm'] for w in windows),crossed=sum(w['crossed'][0] for w in windows),jumps=sum(w['jumps'][0] for w in windows),newCross=sum(w['newCrossed'] for w in windows),newJumps=sum(w['newJumps'] for w in windows),newNear=sum(w['offImpulse']['newNear'] for w in windows),newOverlap=sum(w['offImpulse']['newOverlap'] for w in windows),ground=[])
 for i in range(3):
  bands=[w['ground'][i] for w in windows]
  out[name]['ground'].append(dict(band=bands[0]['band'],requireSupport=bands[0]['requireSupport'],low=[sum(b['low'][k] for b in bands) for k in [0,1]],lost=sum(b['lost'] for b in bands),gained=sum(b['gained'] for b in bands),skids=sum(b['skids'][1] for b in bands),newSkids=sum(b['newSkids'] for b in bands),extraRun=max(b['extraRunMm'] for b in bands)))
 out[name]['passages']=[]
 for d in data:
  for w in d['results']:
   p=w['anchor']['pose']
   one=dict(seed=d['report']['seed'],who=w['id'],name=w['name'],tick=w['at'],preDrop=w['pre'][0]['hip']-w['pre'][1]['hip'],atDrop=p[0]['hip']-p[1]['hip'],pitchChange=p[1]['pitch']-p[0]['pitch'],side=w['anchor']['outline']['side']['fraction'],front=w['anchor']['outline']['front']['fraction'],gap=p[1]['gap'],lowest=min(p[1]['sole']))
   out[name]['passages'].append(one)
clock=get('r4-clock')
out['clock']={k:sum(p[k] for d in clock for p in d['samples']) for k in ['normal','quarter','direct','reverse','wholeCast','comparisons','exactEvents']}
out['clock'].update({k:sum(d['axis'][k] for d in clock) for k in ['players','substantial','opposite','neutral']})
for key in ['r2','r3-screen']:
 results=get(key)
 screen={k:sum(d[k] for d in results) for k in ['rows','boots','newNear','newOverlap','newCross','newJump','hits']}
 screen.update({k:[sum(d[k][i] for d in results) for i in [0,1]] for k in ['near','overlap','crossings','jumps']})
 screen.update(maxMarkerMm=max(d['maxChange']['mm'] for d in results),maxImpactErrorMm=max(max(abs(e['gap'][1]) for e in d['allImpacts']) for d in results),maxWorseImpactMm=max(d['worstImpact']['extra'] for d in results),bands=[])
 for i in range(3):
  a=[d['bands'][i] for d in results]
  screen['bands'].append(dict(band=a[0]['mm'],fixed=a[0]['fixed'],down=[sum(q['down'][k] for q in a) for k in [0,1]],lost=sum(q['lost'] for q in a),gained=sum(q['gained'] for q in a),skids=[sum(q['skids'][k] for q in a) for k in [0,1]],newSkids=sum(q['newSkids'] for q in a),extraRun=max(q['extraRun'] for q in a),maxStep=max(q['maxStep'][1] for q in a)))
 out[key]=screen
print(json.dumps(small(out),indent=2))
