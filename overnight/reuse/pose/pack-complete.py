"""Retain the byte-exact core and add only the separate observer and its tests."""
import os,runpy,subprocess as sp,tempfile
from pathlib import Path
out=Path(__file__).resolve().parent
frozen=runpy.run_path(str(out/'pack.py'))
base,git,sha=(frozen[k] for k in ['base','git','sha'])
core=(out/'pose.patch').read_bytes()
assert sha(core)=='6bb2313d0d7af82eeb9bd8966486ec91f152000ff52a10654f46ab045ee733a2'
folder=Path('research/phase1/pose-requests')
extras=[folder/'requests.mjs',folder/'requests.test.mjs']
assert sorted(folder.iterdir())==extras
patch=core
for f in extras:
    assert not f.is_symlink() and f.is_file()
    data=f.read_bytes()
    assert data.isascii() and data.endswith(b'\n')
    assert all(x.rstrip()==x for x in data.splitlines())
    diff=sp.run(['git','diff','--no-index','--full-index','--no-ext-diff','--no-color','--','/dev/null',str(f)],stdout=sp.PIPE)
    assert diff.returncode==1 and b'new file mode 100644' in diff.stdout
    patch+=diff.stdout
assert not any(x in patch for x in [b'/Users/',b'/private/',b'/tmp/',b'Football-phase1.',b'/Downloads/',b'@gmail.com',b'sample_1925299',b'GIT binary patch'])
paths=frozen['paths']+extras
assert len(git('apply','--numstat','-',input=patch).decode().splitlines())==len(paths)
with tempfile.TemporaryDirectory(dir=out) as d:
    env=dict(os.environ,GIT_INDEX_FILE=d+'/index')
    git('read-tree',base,env=env)
    git('apply','--cached','--check','--whitespace=error-all','-',input=patch,env=env)
    git('apply','--reverse','--check','-',input=patch)
    git('apply','--whitespace=error-all','-',input=patch,cwd=d)
    for path in paths:assert (Path(d)/path).read_bytes()==path.read_bytes()
files={'pose-complete.patch':patch,'complete.sha256':''.join(sha(f.read_bytes())+'  '+str(f)+'\n' for f in paths).encode()}
for name,content in files.items():
    target=out/name
    if target.exists():assert target.read_bytes()==content
    else:target.write_bytes(content)
print('Complete patch applied in a temporary index at',base,'and a disposable directory with byte equality and a reverse check.')
print('Source count',len(paths),'patch bytes',len(patch),'SHA-256',sha(patch))
print(git('apply','--stat','-',input=patch).decode().splitlines()[-1])
