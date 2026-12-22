"""Verify trials before running anything on unopened inputs."""
from pathlib import Path
from datetime import datetime,timezone
import sys,os,hashlib,subprocess,json
O=Path(__file__).resolve().parent
path=O/'freeze.json'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
known=json.loads((O.parent/'encounter/freeze.json').read_text())['files']
files={k:sha(k) for k in sorted(known)}
diff=sorted(k for k in files if known[k]!=files[k])
assert diff==['research/phase1/encounter/duel.mjs','research/phase1/encounter/limbs.mjs','src/physics/motion.ts','src/physics/strike.ts'],diff
for f in sorted(Path('research/phase1/contact').iterdir()):files[str(f)]=sha(f)
assert len(files)==100
evidence=['PLAN.md','CHALLENGES.md','WAVE.md','SELECTION.md','coordination-freeze.txt','inputs.json','contact.patch','contact-increment.patch',
  'generators.mjs','lib.mjs','local.mjs','fresh.mjs','compare.mjs','live.mjs','effect.mjs','ordered-audit.py','tally.py','details.py','independent.py','freeze.py',
  'results/summary.json','results/history.json.gz','results/ledger.json','results/skin.json.gz','results/late.json.gz','results/all-down.json.gz','projected-controls.json.gz',
  'census.mjs','replay.mjs','splits.mjs','sensitivity.mjs','skin.mjs','controls.mjs','ordered-controls.mjs','late.mjs','directions.mjs','package.py','history.sh','checks.sh','job','run','meter.py','../encounter/round16.json.gz','../slot.py']
evidence+=['../'+p for p,h in json.loads((O/'inputs.json').read_text()).items()]
inputs={k:sha(O/k) for k in sorted(evidence)}
for k,h in json.loads((O/'inputs.json').read_text()).items():assert inputs['../'+k]==h
groups={'solo-ordinary':[9879500,16],'solo-wider':[9879600,16],'pair-ordinary':[9879700,16],'pair-wider':[9879800,16],'angle-oblique':[9879900,32]}
data=dict(base=base,tree='57357f9e145f8e870d1d0c6f3bb416ff81bbed51',groups=groups,files=files,evidence=inputs)
if '--seal' in sys.argv:
    assert not (O/'fresh').exists()
    assert all('--smoke' in r['cmd'] for r in map(json.loads,(O/'compute.jsonl').read_text().splitlines()) if any('fresh.mjs' in k for k in r['cmd']))
    assert 'overlap []' in (O/'coordination-freeze.txt').read_text()
    data['created']=datetime.now(timezone.utc).isoformat()
    with path.open('x') as f:json.dump(data,f,indent=2);f.write('\n')
old=json.loads(path.read_text())
data['created']=old['created']
assert old==data
print(data['created'],'UTC. Sealed',len(files),'sources and assets',len(inputs),'evidence and tools. SHA-256',sha(path))
