"""Seal before any unseen start. Later invocations compare every pinned byte."""
from pathlib import Path
from datetime import datetime,timezone
import hashlib, json, sys, subprocess
out=Path(__file__).resolve().parent
target=out/'freeze.json'
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
git=lambda *args:subprocess.check_output(['git','-c','core.fsmonitor=false',*args]).decode().strip()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert git('diff','--name-only')=='src/body/controller.ts'
assert not git('diff','--cached','--name-only')
known=json.loads((out.parent/'timing/freeze.json').read_text())['files']
paths=set(known)
for name in ['research/phase1','src/body','src/physics','src/small-match/perception']:
 paths.update(str(p) for p in Path(name).rglob('*') if p.is_file() and p.suffix in ('.mjs','.ts','.html','.md'))
paths.update(['package.json'])
trial_files={p:h(p) for p in sorted(paths)}
assert [p for p in sorted(known) if known[p]!=trial_files[p]]==[
 'research/phase1/feet/feet.mjs','research/phase1/feet/measure.mjs','research/phase1/feet/rig.mjs','research/phase1/timing/trial.mjs']
evidence={p:h(out/p) for p in ['PLAN.md','selection.md','reservations.txt','round16-plan.md','deadline-plan.md','round18-plan.md','coordination-freeze.txt','../timing/timing.patch','../timing/freeze.json','../receipts/strike-audit-v1.json','replay/clips.jsonl.gz','baseline.json']}
assert evidence['../timing/timing.patch']=='6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547'
holdouts={'validation':[9868500,9868531],'broad':[9868800,9868831],'return':[9868600,9868615],'open':[9868700,9868715]}
data=dict(base=base,files=trial_files,evidence=evidence,holdouts=holdouts)
if '--seal' in sys.argv:
 assert not (out/'frozen').exists()
 assert not any(('study.mjs", "'+group+'"') in (out/'compute.jsonl').read_text() for group in holdouts)
 assert len(json.loads((out/'feedback.json').read_text()))==19
 data['created']=datetime.now(timezone.utc).isoformat()
 with target.open('x') as f:json.dump(data,f,indent=2);f.write('\n')
stored=json.loads(target.read_text())
data['created']=stored['created']
assert data==stored
print(data['created'],len(trial_files),'files and',len(evidence),'evidence inputs, SHA256',h(target))
