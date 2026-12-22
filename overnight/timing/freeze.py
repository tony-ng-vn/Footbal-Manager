"""Pin or verify the exact selected sources, prerequisites and plan."""
from pathlib import Path
import hashlib,sys,os,json,subprocess,datetime
out=Path(__file__).resolve().parent
feet=out.parent/'feet/follow-through'
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
assert subprocess.check_output(['git','diff','--name-only',base],text=True).splitlines()==['src/body/controller.ts']
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
key=out/'freeze.json'
if len(sys.argv)>1 and sys.argv[1]=='create':
 assert not key.exists() and not (out/'frozen').exists()
 paths=[Path(l.split('  ')[1]) for l in (feet/'frozen.sha256').read_text().splitlines()]
 for folder in ['research/phase1/feet','research/phase1/timing']: paths.extend(sorted(Path(folder).glob('*.mjs')))
 paths.extend(map(Path,['src/small-match/perception/sight.ts','src/small-match/model.ts','src/types.ts','src/body/surface.ts','src/small-match/angles.ts']))
 for line in (feet/'frozen.sha256').read_text().splitlines():
  h,p=line.split('  ')
  if not p.endswith('/feet.mjs'): assert sha(p)==h,p
 assert sha('research/phase1/timing/policy.mjs')==sha(out/'round4/policy.mjs')
 external=['PLAN.md','selection.md','reservations.txt','../feet/follow-through/feet.patch','../feet/follow-through/frozen.sha256']
 obj=dict(created=datetime.datetime.now(datetime.timezone.utc).isoformat(),base=base,chosen=4,
  files={str(p):sha(p) for p in paths},evidence={name:sha(out/name) for name in external},
  holdouts={'validation':[9867400,9867431],'final':[9867500,9867563],'broad':[9867800,9867895]})
 with key.open('x') as f: json.dump(obj,f,indent=2); f.write('\n')
m=json.loads(key.read_text())
for p,h in m['files'].items(): assert sha(p)==h,p
for p,h in m['evidence'].items(): assert sha(out/p)==h,p
print(m['created'],len(m['files']),'files and',len(m['evidence']),'external digests verified',sha(key))
