from pathlib import Path
from datetime import datetime,timezone
import hashlib,sys,json,subprocess
out=Path(__file__).parent
lab=Path('research/phase1/locomotion/pace')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
assert subprocess.check_output(['git','diff','--name-only',base],text=True).splitlines()==['src/small-match/movement.ts']
files=[Path('src/small-match/movement.ts'),*sorted(lab.glob('*.ts')),*sorted(lab.glob('*.py'))]
record={str(p):sha(p) for p in files}
freeze=out/'freeze.json'
if sys.argv[1]=='seal':
 assert not (out/'validation').exists() and not (out/'confirmation').exists()
 for f in (out/'final-dev').glob('[0-9]*.json'):
  s=json.loads(f.read_text()); p=json.loads((out/'development'/f.name).read_text())
  s['active'].pop('early',None);assert s==p
  assert (Path('artifacts/phase1/pace/final-dev')/f.name).read_bytes()==(Path('artifacts/phase1/pace/development')/f.name).read_bytes()
 assert sha(out/'r8.json')==sha(out/'course-check.json')
 item=dict(utc=datetime.now(timezone.utc).isoformat(),base=base,selected='approach',round=8,default='stock',
  result='No general candidate meets the quiet screen in development. Freeze the simpler constrained brake for falsification only. Both positive-lead solutions lost contacts. Round 9 added a condition without a useful arrival gain.',
  development=[2201,2202,2203,2204,2205,83167],validation=[9852600,9852601,9852602,9852603],confirmation=[9852700,9852701,9852702,9852703],
  plan='Each fresh group uses all four seeds with both signs. Pair directions within seed. Validation compact line -3, press .40. Confirmation advanced line 5, press .95. First 60 s. Score all settled losses and eligible strikes. First eligible loss per run live at the event and one second earlier, first stable pass live. Measure changing event identities separately. Run both panels regardless of verdict. Never select or modify the law on either.',
  controls='Fresh 5.15 m/s deliveries with point drift 0, +/-0.65 and +/-1.85 m/s, perturbed controlled routes, both chase signs. No damping.',
  previousChecks='All six prior development results exactly reproduced after algebraic simplification. Only the pre-loss live branch was added. The controlled drill file is byte-identical. Full 2201 home-6 tick 460 signature and private belief confirmed.',
  sources=record,sourcePlans={s:sha(out/s) for s in ['protocol.md','additional.md','development-summary.json','r8.json','stress8.json','signed.json']})
 freeze.open('x').write(json.dumps(item,indent=2)+'\n')
else:
 item=json.loads(freeze.read_text())
 assert item['sources']==record
 for k,h in item['sourcePlans'].items():assert sha(out/k)==h
print('frozen:',item['utc'],item['selected'],len(record),'source digests',sha(freeze))
