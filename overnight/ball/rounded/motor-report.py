from pathlib import Path
import json,sys,collections,gzip
p=Path(__file__).parent
for label in sys.argv[1:]:
 rows=json.loads((p/(label+'-motor.json')).read_text())
 for name in ['stock','catch','cylinder','precise','unified']:
  a=[r for r in rows if r['name']==name]
  if not a: continue
  for k in sorted(set(r['kind'] for r in a)):
   g=[r for r in a if r['kind']==k]
   print(name,k,len(g),'load/strike/early/prior/retained',*(sum(r[n] for r in g) for n in ('raw','powered','early','preload','severe')),'min mm',round(1000*min(r['min'] for r in g),5),'peak',max(r['peak']['peak']for r in g),'released',sum(not r['heldEnd']for r in g))
