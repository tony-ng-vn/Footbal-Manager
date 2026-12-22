from pathlib import Path
import os, subprocess, tempfile, json, hashlib
O=Path(os.environ['O'])
L=Path(os.environ['L'])
d=json.loads((O/'freeze.json').read_text())
base=d['base']
sha=lambda b:hashlib.sha256(b).hexdigest()
def git(*args,env=None):
    return subprocess.check_output(['git',*args],env=env)
assert git('rev-parse','HEAD').decode().strip()==base
assert git('diff','--name-only',base,'--')==b''
assert git('diff','--cached','--name-only')==b''
assert sorted(d['sources'])==sorted(str(p) for p in L.rglob('*') if p.is_file())
chunks=[]
for path,digest in d['sources'].items():
    assert Path(path).is_relative_to(L) and not Path(path).is_symlink()
    assert sha(Path(path).read_bytes())==digest
    assert git('ls-tree',base,'--',path)==b''
    diff=subprocess.run(['git','diff','--no-index','--no-ext-diff','--binary','--','/dev/null',path],capture_output=True)
    assert diff.returncode==1 and diff.stdout.startswith(b'diff --git') and not diff.stderr
    chunks.append(diff.stdout)
patch=b''.join(chunks)
assert b'/Users/' not in patch and b'node_modules/' not in patch and patch.isascii()
out=O/'transfer.patch'
if not out.exists():
    with out.open('xb') as f: f.write(patch)
assert patch==out.read_bytes()
git('apply','--reverse','--check','--whitespace=error-all',str(out))
objects=git('rev-parse','--path-format=absolute','--git-common-dir').decode().strip()+'/objects'
with tempfile.TemporaryDirectory(dir=O,prefix='check-index-') as tmp:
    home=Path(tmp)
    (home/'objects').mkdir()
    env=dict(os.environ,GIT_INDEX_FILE=str(home/'index'),GIT_OBJECT_DIRECTORY=str(home/'objects'),
        GIT_ALTERNATE_OBJECT_DIRECTORIES=objects,GIT_OPTIONAL_LOCKS='0')
    git('read-tree',base,env=env)
    git('apply','--cached','--check','--whitespace=error-all',str(out),env=env)
    git('apply','--cached','--whitespace=error-all',str(out),env=env)
    git('diff','--cached','--check',base,env=env)
    names=git('diff','--cached','--name-only',base,env=env).decode().splitlines()
    assert sorted(names)==sorted(d['sources'])
    for path in names:
        assert git('show',':'+path,env=env)==Path(path).read_bytes()
    print('Base',base)
    print('Private cached apply, strict whitespace, reverse check and byte comparison passed.')
    print(git('diff','--cached','--stat',base,env=env).decode().rstrip())
assert git('diff','--cached','--name-only')==b''
assert git('diff','--name-only',base,'--')==b''
print('Real index and tracked files clean. Bytes',len(patch),'sha256',sha(patch))
