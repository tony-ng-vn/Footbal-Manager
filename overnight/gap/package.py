"""Verify a source-only patch using a temporary index and disposable objects."""
import hashlib
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile

here=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
source=here/'source'
slug=Path('research/phase1/gap')
out=here/'gap.patch'
sha=lambda b:hashlib.sha256(b).hexdigest()

def git(*args,env=None):
    return sp.check_output(['git',*args],env=env)

def clean():
    assert git('rev-parse','HEAD').decode().strip()==base
    assert not git('diff','--name-only',base,'--','src','research/contact','public/motion')
    assert not git('ls-tree',base,'--',str(slug))
    return git('status','--porcelain=v1','--untracked-files=normal')

previous=clean()
files=sorted(p.relative_to(source) for p in (source/slug).iterdir())
chunks=[]
for name in files:
    p=source/name
    assert p.is_file() and not p.is_symlink() and p.suffix in ('.mjs','.md','.html')
    result=sp.run(['git','diff','--no-index','--binary','--no-ext-diff','--','/dev/null',str(name)],
                  cwd=source,capture_output=True)
    assert result.returncode==1 and result.stdout.startswith(b'diff --git ') and not result.stderr
    chunks.append(result.stdout)
patch=b''.join(chunks)
assert patch.isascii() and b'/Users/' not in patch and b'node_modules/' not in patch
assert b'data:image/png;base64,iVBOR' not in patch
if '--create' in sys.argv:
    with out.open('xb') as f:
        f.write(patch)
assert out.read_bytes()==patch
objects=git('rev-parse','--path-format=absolute','--git-common-dir').decode().strip()+'/objects'
with tempfile.TemporaryDirectory(prefix='proof of source ',dir=here) as temp:
    folder=Path(temp)
    (folder/'objects').mkdir()
    env=dict(os.environ,GIT_INDEX_FILE=str(folder/'index'),GIT_OBJECT_DIRECTORY=str(folder/'objects'),
             GIT_ALTERNATE_OBJECT_DIRECTORIES=objects,GIT_OPTIONAL_LOCKS='0')
    git('read-tree',base,env=env)
    git('apply','--cached','--check','--whitespace=error-all',str(out),env=env)
    git('apply','--cached','--whitespace=error-all',str(out),env=env)
    git('diff','--cached','--check',base,env=env)
    names=git('diff','--cached','--name-only',base,env=env).decode().splitlines()
    assert names==list(map(str,files))
    (folder/slug).mkdir(parents=True)
    for name in names:
        blob=git('show',':'+name,env=env)
        assert blob==(source/name).read_bytes()
        (folder/name).write_bytes(blob)
    git('apply','--cached','--reverse','--check','--whitespace=error-all',str(out),env=env)
    git('apply','--cached','--reverse','--whitespace=error-all',str(out),env=env)
    assert not git('diff','--cached','--name-only',base,env=env)
    print('Private index forward, reverse, exact file set, whitespace and bytes passed.',flush=True)
    print(base,len(names),'additions',len(patch),'patch bytes',sha(patch),flush=True)
    if '--repeat' in sys.argv:
        script=folder/slug
        diagnostic=os.environ.get('DIAGNOSTIC',str(here))
        sp.run(['node','--single-threaded',str(script/'build.mjs'),diagnostic,'--compare'],check=True)
        sp.run(['node','--single-threaded','--test','--test-isolation=none','--test-concurrency=1',
                '--test-reporter=tap',str(script/'offline.test.mjs')],env=dict(os.environ,DIAGNOSTIC=diagnostic),check=True)
        proof=sp.check_output(['node','--single-threaded',str(script/'isolate.mjs')])
        assert proof==(here/'isolation.json').read_bytes()
        print('Independent one-cue diagnostic repeated byte for byte.')
assert clean()==previous
print('Original checkout status is unchanged.')
