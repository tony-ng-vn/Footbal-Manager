import hashlib, json, os, subprocess, sys
from pathlib import Path
D=Path(os.environ['D'])
git=lambda *a: subprocess.check_output(['git',*a],text=True).strip()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert Path.cwd()==Path('$EXPERIMENT_CHECKOUT')
assert git('rev-parse','HEAD')==base and not git('diff','--name-only',base) and not git('diff','--cached','--name-only')
p=D/'later-full.patch'
assert sha(p)=='7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43'
assert sha(D/'freeze.json')=='f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da'
assert sha(D.parent/'receipt-2201.json.gz')=='887220172aec2b4afa150e47cc6a4f44f926466cb49262ddccd655b3041ab0eb'
manifest=(D/'SHA256SUMS').read_text().splitlines()
for row in manifest:
    h,name=row.split('  ',1)
    assert sha(D/name)==h,name
freeze=json.loads((D/'freeze.json').read_text())
assert freeze['base']==base
for name,h in freeze['fixedInputs'].items():
    assert sha(Path('public/motion/actions.bin') if name=='motion' else D/name)==h,name
print('Checked base',base,'manifest',len(manifest),'fixed',len(freeze['fixedInputs']),'patch',sha(p),flush=True)
files=freeze['files']
assert len(files)==41 and all(n.startswith(('research/phase1/later/','research/phase1/transfer/')) for n in files)
assert sorted(x.split('\t')[-1] for x in git('apply','--numstat',str(p)).splitlines())==sorted(files)
if sys.argv[1:]==['apply']:
    assert not any(Path(n).exists() for n in files)
    git('apply','--check','--whitespace=error-all',str(p))
    git('apply','--whitespace=error-all',str(p))
git('apply','--reverse','--check','--whitespace=error-all',str(p))
for name,h in files.items(): assert sha(Path(name))==h,name
print('Verified 41 sources, reverse application and receipt.',sha(D.parent/'receipt-2201.json.gz'))
