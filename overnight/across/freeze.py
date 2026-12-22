from pathlib import Path
import datetime,subprocess,hashlib,json,sys,os
A=Path(os.environ['A'])
D=A.parent
T=D/'timing'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert git('diff','--name-only')=='src/body/controller.ts'
assert not git('diff','--staged','--name-only')
f=json.loads((T/'freeze.json').read_text())
files={**f['files']}
for k,v in files.items():assert sha(k)==v,k
for folder in ['feet','timing','across']:
 for p in sorted(Path('research/phase1',folder).rglob('*')):
  if p.is_file():files[str(p)]=sha(p)
for k in ['src/body/surface.ts','src/random.ts','src/types.ts','research/contact/drills.ts','research/contact/reach.mjs','src/small-match/perception/sight.ts']:files[k]=sha(k)
evidence=['PLAN.md','selection.md','final-plan.md','draws.json','match.json','match.py','draw.mjs','development.mjs','slow.mjs','phase.mjs','nearby.mjs','vision.mjs','envelope.mjs','record.mjs','frozen.mjs','job','run','batch','measure.py','freeze.py','../timing/timing.patch','../timing/local.mjs','../timing/freeze.json','../receipts/sole-bound.mjs','../receipts/sole-scan-03.json']
evidence+=[p.name for p in sorted(A.glob('round*-plan.md'))]
groups=['validation','cross','follow','unseen','head','slowFollow']
data=dict(base=base,archivedTree='cc6cdd4e6bae43f1d85d0c3fe48793afa2efde32',files=files,evidence={k:sha(A/k) for k in evidence},groups=groups,chosen='reserve',arms=['stride','fixed','clock','original','ready','guard','reserve'],booking=[9883000,9883999],node=subprocess.check_output(['node','--version'],text=True).strip())
file=A/'freeze.json'
if '--check' in sys.argv:
 old=json.loads(file.read_text()); time=old.pop('frozen')
 assert data==old
else:
 for g in groups:
  for suffix in ['.json','.jsonl.gz','-events.jsonl.gz']: assert not (A/(g+suffix)).exists()
 time=datetime.datetime.now(datetime.timezone.utc).isoformat()
 with file.open('x') as h:json.dump(dict(frozen=time,**data),h,indent=2);h.write('\n')
print(time,len(files),'source and input files,',len(evidence),'evidence inputs including decisions and timings. Manifest',sha(file))
