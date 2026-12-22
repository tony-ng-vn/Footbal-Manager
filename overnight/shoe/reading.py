import json,csv
from pathlib import Path
S=Path(__file__).parent
t=json.loads((S/'totals.json').read_text())
for key in ['credit','historical','fresh','transfer','held-primary','middle','reserve','material']:
 a=t[key]
 print(key,'paired',a['paired'],'earlier/later',a['capturedBeforeOld'],a['counterfactualAfterOld'],'inside',a['insideKeys'],a['insideMissed'],'positive near',a['noContactNearestMm'].get('min'),'cohort gain counts',a['gainDraws'])
 for m in ['absMm','timeMs','normalDeg','closingMps','exitDeg','materialMps']:
  v=a['metrics'][m]
  print(m,*[round(v[x][s],7) for s in ['median','p90','max'] for x in ['old','new']],v['better'],v['worse'])
 print('finer',a['refinedCount'],*[t.get('max') for t in a['finer'].values()],'speeds',a['sweepMps'].get('min'),a['sweepMps'].get('max'))
 if key in ['credit','historical','transfer','material']:
  for k,v in a['terms'].items():
   v=v.get('abs',v)
   print(k,*[round(v[s],10) for s in ['median','p90','max']])
for row in csv.DictReader((S/'events.csv').open()):
 if row['vsOld']=='gain' and row['cohort']!='material' or row['cohort'] in ['validation','broad'] and row['newMm'] and abs(float(row['newMm']))>.01 or row['cohort']=='transfer' and row['interior']=='True':
  print('inspect',*[row[k] for k in ('cohort','case','oldStatus','oldName','referenceName','oldS','referenceS','newS','region','oldMm','newMm','clearNearestMm','interior')])
