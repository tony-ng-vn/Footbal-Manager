import sys,json,gzip
from pathlib import Path
for name in sys.argv[1:]:
 p=Path(__file__).parent/(name+'-pressure-raw.json.gz')
 for r in json.load(gzip.open(p)):
  if r['sign']!=1 or r['reverse'] or r['type']=='pinch':continue
  arr=[(g['step'],h['id'],round(1e6*h['gap'],4),round(1000*h['z'],5),h['prior'],h['simultaneous'])for g in r['groups'] for h in g['loads'] if h['gap']>1e-6]
  if arr and r['name'] in ('whole','finite','both'):print(r['name'],r['type'],r['seed'],arr[:5])
