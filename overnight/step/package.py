"""Make and apply a research-only patch in a temporary index and object store."""
from freeze import root, check, lab, sha
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import subprocess, json, os, sys
pins=check()
base=pins['base']
names=sorted(pins['code'])
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
    return subprocess.run(['git','-c','index.threads=1','-c','pack.threads=1','-c','core.fsmonitor=false',
        '-c','core.autocrlf=false',*args],input=data,stdout=subprocess.PIPE,env=env,check=True).stdout
def val(*args,**kwargs): return git(*args,**kwargs).decode().strip()
def confirm(path,data):
    if path.exists():
        assert data==path.read_bytes(),path
    else:
        assert '--check' not in sys.argv
        path.parent.mkdir(exist_ok=True,parents=True)
        with path.open('xb') as f: f.write(data)
def apply(patch,reverse=False):
    flags=['--cached','--whitespace=error-all']
    if reverse: flags.append('--reverse')
    git('apply','--check',*flags,'-',data=patch)
    git('apply',*flags,'-',data=patch)
    return val('write-tree')
def clean():
    assert not git('diff','--cached','--name-only','HEAD','--',str(lab))
    assert not git('diff','--name-only',base,'--','src','public/motion','research/contact',str(lab))
clean()
assert val('rev-parse','HEAD')==base
objects=Path(val('rev-parse','--git-path','objects')).resolve()
before=val('rev-parse',base+'^{tree}')
with TemporaryDirectory(dir=root) as td:
    temp=Path(td)
    (temp/'obj').mkdir()
    env.update(GIT_INDEX_FILE=str(temp/'index'),GIT_OBJECT_DIRECTORY=str(temp/'obj'),
               GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    assert val('write-tree')==before
    assert not git('ls-files','--',*names)
    rows=[]
    for p in names:
        body=Path(p).read_bytes()
        assert Path(p).parent==lab and Path(p).suffix in ('.mjs','.md')
        assert body.isascii() and body.endswith(b'\n')
        oid=val('hash-object','-w','--stdin',data=body)
        rows.append('100644 '+oid+'\t'+p+'\n')
    git('update-index','--index-info',data=''.join(rows).encode())
    after=val('write-tree')
    patch=git('diff','--cached','--binary','--full-index','--no-ext-diff','--no-textconv',base)
    assert sum(row.startswith(b'diff --git ') for row in patch.splitlines())==len(names)
    for forbidden in (b'/Users/',b'node_modules/',b'.entire/',b'Football-phase1.',b'GIT binary patch'):
        assert forbidden not in patch,forbidden
    confirm(root/'step.patch',patch)
    git('read-tree',base)
    assert apply(patch)==after
    git('diff','--cached','--check',base)
    assert sorted(val('diff','--cached','--name-only',base).splitlines())==names
    data=git('cat-file','--batch',data=''.join(':'+p+'\n' for p in names).encode())
    for name in names:
        header,data=data.split(b'\n',1)
        n=int(header.split()[-1])
        blob,data=data[:n],data[n+1:]
        assert blob==Path(name).read_bytes() and sha256(blob).hexdigest()==pins['code'][name]
        confirm(root/'source'/name,blob)
    assert not data
    assert apply(patch,True)==before
    assert not git('diff','--cached','--name-only',base)
for key in ['GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']:
    del env[key]
clean()
git('apply','--reverse','--check','--whitespace=error-all',str(root/'step.patch'))
check(root/'source')
out=dict(base=base,baseTree=before,appliedTree=after,reversedTree=before,added=names,
         patchSha256=sha(root/'step.patch'),bytes=len(patch),freezeSha256=sha(root/'freeze.json'),
         shimSha256=sha(root/'observe-loader.mjs'),stanceSha256=sha(root/'stance.mjs'))
confirm(root/'patch-proof.json',(json.dumps(out,indent=2)+'\n').encode())
print(out['patchSha256'],out['bytes'],'bytes,',len(names),'exact additions. Apply, reverse, whitespace and extracted sources verified.',after)
