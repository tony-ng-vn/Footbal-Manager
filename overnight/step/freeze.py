"""Pin source, prior decisions, registered challenges and independent inputs."""
from pathlib import Path
from hashlib import sha256
import json, os, subprocess, sys, time
root=Path(os.environ['S'])
lab=Path('research/phase1/step')
def sha(p):
    assert not p.is_symlink() and p.is_file()
    return sha256(p.read_bytes()).hexdigest()
def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def freeze():
    head=git('rev-parse','HEAD')
    assert head=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
    assert not git('diff','HEAD','--name-only','--','src','public/motion','research/contact')
    assert not list((root/'results').glob('panel-*.json')) or \
        sorted(p.stem for p in (root/'results').glob('panel-*.json'))==['panel-focal']
    inputs=sorted(p for p in (root/'inputs').rglob('*') if p.is_file())
    names=['protocol.md','selection.md','CORRECTIONS.md','run.sh','freeze.py','results/panel-focal.json']
    out=dict(base=head,utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
             node=subprocess.check_output(['node','--version'],text=True).strip(),
             coordination=git('rev-parse','origin/coordination'),motion=sha(Path('public/motion/actions.bin')),
             code={str(p):sha(p) for p in sorted(lab.iterdir())},
             evidence={str(p.relative_to(root)):sha(p) for p in inputs+[root/n for n in names]},
             cases=['focal','short','approach','home','away'],
             order=['gait','zero','once','retry','confirm'],candidate='retry',selection='selection.md',
             prefix_seconds={'2203':7,'2204':4,'2205':4},receipt='2201')
    with (root/'freeze.json').open('x') as f:
        json.dump(out,f,indent=2)
        f.write('\n')
def check(code=Path('.')):
    pins=json.loads((root/'freeze.json').read_bytes())
    assert git('rev-parse','HEAD')==pins['base']
    assert sha(Path('public/motion/actions.bin'))==pins['motion']
    assert sorted(str(p.relative_to(code)) for p in (code/lab).iterdir())==sorted(pins['code'])
    for path,digest in pins['code'].items():
        assert digest==sha(code/path),path
    for path,digest in pins['evidence'].items():
        assert digest==sha(root/path),path
    print(pins['utc'],len(pins['code']),'code files and',len(pins['evidence']),'input and protocol hashes match',sha(root/'freeze.json'))
    return pins
if __name__=='__main__':
    if '--check' not in sys.argv:
        freeze()
    check()
