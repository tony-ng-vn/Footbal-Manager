"""Package the exact local source without staging or reapplying gameplay."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess as sp, os, hashlib, json, sys, re
here = Path(__file__).resolve().parent
root = Path.cwd()
src = Path('research/phase1/manager')
base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
expected = '9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
sha = lambda b: hashlib.sha256(b).hexdigest()
def git(*args, **kwargs):
    return sp.check_output(['git',*args], **kwargs)
def names(*args):
    return sorted(p.decode() for p in git(*args, '-z').split(b'\0') if p and not p.startswith(b'.entire/'))
head = git('rev-parse','HEAD').decode().strip()
assert head == base
assert not git('diff','--cached','--name-only')
joint = (here.parent/'Joint.patch').read_bytes()
assert sha(joint) == expected and joint.endswith(b'\n')
expected_files = {m[2]:m[1] for m in re.finditer(r'^([0-9a-f]{64})  ((?:src|tests)/\S+)$',(here/'pin.log').read_text(),re.M)}
assert len(expected_files)==7
assert names('diff','--name-only',base)==sorted(expected_files)
assert all(sha(Path(k).read_bytes())==v for k,v in expected_files.items())
new = names('ls-files','--others','--exclude-standard')
assert new and all(Path(k).parent==src and not Path(k).is_symlink() for k in new)
assert sorted(str(k) for k in src.iterdir())==new
delta = b''
for k in new:
    proc=sp.run(['git','-c','core.quotePath=true','diff','--no-index','--binary','--full-index','--no-ext-diff','--','/dev/null',k],capture_output=True)
    assert proc.returncode == 1 and not proc.stderr
    assert b'new file mode 100644' in proc.stdout
    delta+=proc.stdout
full = joint + delta
for forbidden in [b'/Users/',b'/private/tmp',b'node_modules/',b'.entire/',b'GIT binary patch',b'new file mode 120000',b'.env.local']:
    assert forbidden not in full, forbidden
git('diff','--check','HEAD')
with TemporaryDirectory(prefix='patch-check-',dir=here) as tmp:
    env={**os.environ, 'GIT_INDEX_FILE':str(Path(tmp)/'index')}
    git('read-tree',base,env=env)
    for body in (delta,full):
        git('apply','--cached','--check','--whitespace=error-all','-',input=body,env=env)
        git('apply','--reverse','--check','--whitespace=error-all','-',input=body)
    # Only the new tool sources are materialized to compare their exact bytes.
    target=Path(tmp)/'tool bytes'
    target.mkdir()
    git('apply','--whitespace=error-all','-',input=delta,cwd=target)
    assert all((target/k).read_bytes()==Path(k).read_bytes() for k in new)
outputs = {'increment/manager-only.patch':delta, 'manager.patch':full, 'self-check.mjs':(src/'self-check.mjs').read_bytes()}
for name,data in outputs.items():
    file=here/name
    if '--check' in sys.argv: assert file.read_bytes()==data, name
    else:
        file.parent.mkdir(exist_ok=True)
        with file.open('xb') as out: out.write(data)
report = dict(base=head, branch=git('branch','--show-current').decode().strip(),
    joint=sha(joint),sources={**expected_files,**{k:sha(Path(k).read_bytes()) for k in new}},
    files={k:{'sha256':sha(v),'bytes':len(v)} for k,v in outputs.items()},
    appliedOnceInAssignedWorktree=True,combinedStartsWithExactJoint=full.startswith(joint),
    strictForwardAndReverseChecks=True,toolBytesCompared=len(new),indexUnchanged=True)
result = json.dumps(report,indent=2)+'\n'
if '--check' in sys.argv: assert result==(here/'patch-check.json').read_text()
else: (here/'patch-check.json').write_text(result)
print('Verified',len(expected_files),'original Joint files and',len(new),'tool additions.')
print(json.dumps(report['files'],indent=2))
