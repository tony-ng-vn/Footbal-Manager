import json,sys
def fmt(x):
 if isinstance(x,float): return round(x,4)
 if isinstance(x,list): return [fmt(v) for v in x]
 if isinstance(x,dict):return {k:fmt(v) for k,v in x.items()}
 return x
for path in sys.argv[1:]:
 for entry in json.load(open(path)):
  print(entry['report'])
  for c in entry['results']:
   print(c['name'],c['id'],c['at'],c['samples'],c['action']['action'], 'hip/pitch pre',fmt([[v[k] for v in c['pre']] for k in ['hip','pitch']]),'outline',fmt([a['changedCm2'] for a in c['before']['outline'].values()]))
   print('ground',fmt([(a['low'],a['lost'],a['gained'],a['maxRunMm'],a['extraRunMm'],a['skids'],a['newSkids']) for a in c['ground']]))
   print('cross,new,step,jumps,new,drift',fmt([c[k] for k in ('crossed','newCrossed','maxJointStepMm','jumps','newJumps','maxMarkerDeltaMm')]),'brake',fmt(c['braking']))
   print('off',fmt(c['offImpulse']))
   if 'control' in c: print('control',fmt(c['control']))
   for e in c['events']:print(fmt(e))
