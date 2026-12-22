"""Pin the evaluated code and assets before opening the four extra starts."""
from pathlib import Path
from hashlib import sha256
import json,os,sys,subprocess,time
here=Path(__file__).resolve().parent
entry=here/'Play the duel.html'
file=here/'evidence/freeze.json'
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
paths=[Path(os.environ['F'])/n for n in 'lab.mjs bridge.mjs guard.mjs session.mjs readings.mjs angle.mjs app.mjs view.css index.html pack.mjs reference.mjs bundle-check.mjs proof.mjs'.split()]
paths+=[Path('research/phase1')/n for n in ['duel/surface.mjs','encounter/starts.mjs']]
paths+=[Path('public/motion/actions.bin'),Path('src/body/controller.ts')]
def digest(p): return sha256(p.read_bytes()).hexdigest()
hashes={str(p):digest(p) for p in paths}
hashes[entry.name]=digest(entry)
for d in ['duel','encounter']:
 hashes[d+'.patch']=digest(here.parent/d/(d+'.patch'))
if '--check' in sys.argv:
 assert json.loads(file.read_text())['sha256']==hashes
 print('Verified all',len(hashes),'frozen hashes.')
else:
 assert not (here/'evidence/holdout.txt').exists()
 assert not file.exists()
 with file.open('x') as f: print(json.dumps(dict(base=base,utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),holdout=[9882900,9882901,9882902,9882903],sha256=hashes),indent=2),file=f)
 print('Frozen',len(hashes),'hashes',hashes[entry.name])
