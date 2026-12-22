"""Archive the bulky trial outputs only after checking their exact bytes."""
import hashlib,json,os,tarfile,gzip,re
from pathlib import Path
o=Path(__file__).resolve().parent
a=Path(os.environ['L'])
def sha(b):return hashlib.sha256(b).hexdigest()
def snap(dir):return {str(f.relative_to(dir)):sha(f.read_bytes()) for f in sorted(dir.rglob('*.ts'))}
records={};texts={}
for d in sorted(a.iterdir()):
 if not re.fullmatch('r[0-9]+',d.name):continue
 files=snap(d)
 records[d.name]=files
 for rel,digest in files.items():
  if digest not in texts:texts[digest]=(d/rel).read_text()
assert all(sha(t.encode())==k for k,t in texts.items())
assert all('r'+str(k) in records for k in range(1,24))
assert snap(a/'work')==snap(a/'candidate')
f=json.loads((o/'FREEZE.json').read_bytes())
assert snap(a/'candidate')==f['full']['files'] and snap(a/'solver-only')==f['solver']['files']
assert all(sha((o/n).read_bytes())==h for n,h in f['checks'].items())
assert all(sha((o/(key+'.patch')).read_bytes())==f[key]['sha256'] for key in ('solver','full','incremental'))
data=json.dumps(dict(records=records,texts=texts),sort_keys=True,separators=(',',':')).encode()
(o/'trial-sources.json.gz').write_bytes(gzip.compress(data,compresslevel=4,mtime=0))
assert gzip.decompress((o/'trial-sources.json.gz').read_bytes())==data
# Save the old pre-freeze reports in one verified local archive. Do not touch parent outputs.
items=[p for p in o.iterdir() if p.is_file() and re.match(r'^(?:(?:detail|screen|path|focus|geometry|stop-path|why)-r[0-9]+|r[0-9]+(?:-[-a-z0-9]+)?)\.(?:json|txt|log)$',p.name)]
items.sort()
if items:
 target=o/'trials.tar.gz'
 assert not target.exists()
 with tarfile.open(target,'w:gz',compresslevel=3) as arc:
  for p in items:arc.add(p,arcname=p.name)
 with tarfile.open(target,'r:gz') as arc:
  assert arc.getnames()==[p.name for p in items]
  for p in items:assert arc.extractfile(p.name).read()==p.read_bytes()
 for p in items:p.unlink()
print('Archived and byte checked',len(items),'trial outputs,',len(records),'source snapshots and',len(texts),'unique sources.')
print('Rechecked frozen code, checks and standalone and incremental patch hashes.')
# Record the minimal provenance of the separately mounted lab and historical evidence.
deps={}
def record(d,rel):
 p=d/rel
 assert p.is_file(),p
 deps[str(p.relative_to(o.parent.parent))]=sha(p.read_bytes())
c=Path(os.environ['C']);r=Path(os.environ['R'])
for s in ('lab.mjs','PATCHES.json','caller/trace.mjs','caller/crossing.mjs','caller/controls.mjs','caller/tapes/burst-starts.json','caller/pressure-both.json','negative-1176.json','caller/paths/stock-reference.json.gz'):
 record(c,s)
for s in ('height-free-r9-83167','height-stock-stock','height-r9-stock'):
 record(c,'caller/tapes/'+s+'.json')
for s in ('pinch-ideal.py','pinch-ideal.json','speed-between.json'):record(r,s)
for row in json.loads((o/'bridge.json').read_bytes()):record(r,'speed-'+row['version']+'-'+str(row['seed'])+'.json')
for s in ('full.patch','solver.patch','FREEZE.json','stop.json','bearing.json','bearing-bound.json','live-verified-r9-32.json','live-verified-stock-32.json','live-verified-stock-32.json.gz','live-verified-r9-32.json.gz'):record(o.parent,s)
record(o.parent.parent,'ball/rounded/witnesses.json')
(o/'inputs.json').write_text(json.dumps(deps,indent=2,sort_keys=True)+'\n')
print('Referenced source hashes',len(deps))
print('Deliverable bytes before final documentation',sum(f.stat().st_size for f in o.iterdir() if f.is_file()))
