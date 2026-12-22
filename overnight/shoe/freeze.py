"""Seal the selection and independent trial definitions using the reviewed startup tree."""
from pathlib import Path
from datetime import datetime,timezone
import hashlib,json,sys,subprocess
out=Path(__file__).resolve().parent
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
git=lambda *a:subprocess.check_output(['git','-c','core.fsmonitor=false',*a]).decode().strip()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert git('diff','--name-only')=='src/body/controller.ts'
assert git('diff','--cached','--name-only')==''
known=json.loads((out.parent/'encounter/freeze.json').read_text())['files']
for p,want in known.items():assert h(p)==want,p
paths=set(known)
for name in ['research/phase1','src/body','src/physics']:
 paths.update(str(p) for p in Path(name).rglob('*') if p.is_file() and p.suffix in ('.mjs','.ts','.html','.md'))
files={p:h(p) for p in sorted(paths)}
pins=['freeze.py','PLAN.md','REFINEMENT.md','SOURCES.md','SELECTION.md','equivalence.json','bake.json.gz',
      'checks/preflight.txt','checks/coordination-preseal.txt','../encounter/local.mjs',
      '../encounter/encounter.patch','../encounter/freeze.json','../encounter/skin-audit.json',
      '../encounter/frozen/broad.jsonl.gz','../encounter/frozen/validation.jsonl.gz',
      '../encounter/replay/clips.jsonl.gz','../encounter/replay/held-out.jsonl.gz','../encounter/replay/residual-9868816.jsonl.gz',
      '../feet/follow-through/traces.json.gz','../skinned/stance/contact-witness.json',
      '../skinned/skinned-increment.patch','../skinned/stance/stance-core.patch',
      '../live/Play the duel.html','../live/evidence/proof.json','../live/evidence/browser/browser.json',
      '../contact/results/shoe.csv','../receipts/shoe-anchor.md']
evidence={p:h(out/p) for p in pins}
assert evidence['../encounter/encounter.patch']=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
groups={'fresh':[9881500,9881599],'transfer':[9881800,9881899],'middle':[9881800,9881899]}
data=dict(base=base,files=files,evidence=evidence,groups=groups)
target=out/'freeze.json'
if '--seal' in sys.argv:
 assert not any((out/(name+'.json')).exists() for name in groups)
 for line in (out/'compute.jsonl').read_text().splitlines():
  cmd=json.loads(line)['cmd']
  assert not any(x in groups for x in cmd)
 data['created']=datetime.now(timezone.utc).isoformat()
 data['feedbackThrough']=json.loads((out/'feedback.json').read_text())[-1]['round']
 with target.open('x') as f:json.dump(data,f,indent=2);f.write('\n')
stored=json.loads(target.read_text())
for key in ('created','feedbackThrough'):data[key]=stored[key]
assert data==stored
print('Freeze',data['created'],'through round',data['feedbackThrough'],len(files),'source files',len(evidence),'evidence files',h(target))
