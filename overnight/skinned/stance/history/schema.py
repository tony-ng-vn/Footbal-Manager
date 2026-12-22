from pathlib import Path
import gzip,os,json
p=Path(os.environ['P'])
with gzip.open(p/'held-out.jsonl.gz','rt') as f:
 for line in f:
  if '"9868503-Right-active"' in line[:280]:
   d=json.loads(line)
   break
print(list(d.keys()),len(d['frames']),d['credibleUntil'])
print(d['players'][0]['config'],d['players'][1]['config'])
print(d['frames'][92]['poses'][1])
print(list(d['hits'][0].keys()))
print(d['hits'][0]['side'],d['hits'][0]['player'])
x=json.loads((p/'held-out-poses.json').read_text())[d['name']]
print('reference samples',[(r['t'],r['k'],r['f']) for r in x])
print(x[0]['players'][0]['boots'][0])
