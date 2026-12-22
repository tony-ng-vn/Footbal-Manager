import hashlib, json, sys, datetime
from pathlib import Path
d=Path(__file__).resolve().parent
p=d.parent
s=Path('artifacts/delivery')
r=Path('research/phase1/delivery')
def digest(f):
 return hashlib.sha256(f.read_bytes()).hexdigest()
def tree(root):
 return {str(f.relative_to(root)):digest(f) for f in sorted(root.rglob('*')) if f.is_file()}
checked=s/'checked-v2'/r
assert tree(r)==tree(checked)
pins={f.name:digest(f) for f in [d/name for name in ['PROTOCOL.md','RESERVED.md','FORK-PLAN.md','SIZE.md','confirmation.json','delivery.patch','validation-final.json','package-v2.log','REPAIR.md','freeze.json','recount-dev.json']]}
engines={}
for arm in ('reference','turf','forecast','both'):
 info=tree(s/'arms'/arm/'src')
 engines[arm]=hashlib.sha256(json.dumps(info,sort_keys=True).encode()).hexdigest()
assert len(set(engines.values()))==4
for name,receipt,patch in [('turf','turf-validation','turf/validation/turf.patch'),('forecast','reach-interpolation','reach/interpolation/reach.patch')]:
 expected=json.loads((p/'receipts'/(receipt+'-source.json')).read_text())['sha256']
 pins[name]=digest(p/patch)
 assert pins[name]==expected
data={'pins':pins,'engines':engines,'files':tree(checked)}
file=d/'freeze-v2.json'
if sys.argv[1]=='freeze':
 assert not list(d.glob('final-[1-3]'))
 with file.open('x') as f:
  json.dump(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),manifest=data),f,indent=2)
  f.write('\n')
assert json.loads(file.read_text())['manifest']==data
print(json.loads(file.read_text())['utc'],len(data['files']),'source files and four distinct engine trees verified.',digest(file))
