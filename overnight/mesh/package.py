"""Build both research patches without staging or writing shared Git objects."""
import os, json, hashlib, subprocess, tempfile, sys
from pathlib import Path
M=Path(__file__).resolve().parent
D=M.parent/'transfer/later'
T=Path('research/phase1/mesh')
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
old=D/'later-full.patch'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(old.read_bytes())=='7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43'
assert sha((D/'freeze.json').read_bytes())=='f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da'
prior=json.loads((D/'freeze.json').read_bytes())
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
    return subprocess.run(['git','-c','index.threads=1','-c','pack.threads=1','-c','core.autocrlf=false',
        '-c','core.fsmonitor=false',*args],input=data,env=env,check=True,stdout=subprocess.PIPE).stdout
val=lambda *a:git(*a).decode().strip()
def confirm(p,data):
    if p.exists(): assert p.read_bytes()==data,p
    else:
        assert '--verify' not in sys.argv
        with p.open('xb') as f:f.write(data)
def apply(p,rev=False):
    flags=['--cached','--whitespace=error-all']+(['--reverse'] if rev else [])+[str(p)]
    git('apply','--check',*flags)
    git('apply',*flags)
    return val('write-tree')
def paths(anchor):
    assert not git('diff','--cached','--check',anchor)
    return sorted(val('diff','--cached','--name-only',anchor).splitlines())
def compare(names):
    body=git('cat-file','--batch',data=''.join(':'+p+'\n' for p in names).encode())
    for p in names:
        header,body=body.split(b'\n',1)
        n=int(header.split()[-1])
        assert body[:n]==Path(p).read_bytes(),p
        body=body[n+1:]
    assert not body
assert val('rev-parse','HEAD')==base
assert not git('diff','--name-only',base) and not git('diff','--cached','--name-only')
extra=sorted(str(p) for p in T.rglob('*') if p.is_file())
assert extra and all(p.endswith(('.mjs','.md','.py')) and not Path(p).is_symlink() for p in extra)
files=sorted(list(prior['files'])+extra)
digests={p:sha(Path(p).read_bytes()) for p in files}
assert all(digests[p]==h for p,h in prior['files'].items())
objects=Path(val('rev-parse','--git-path','objects')).resolve()
proof=dict(base=base,baseTree=val('rev-parse','HEAD^{tree}'),laterSha256=sha(old.read_bytes()),
    previousTree=prior['effectiveTree'],files=digests,patches={})
with tempfile.TemporaryDirectory(dir=M) as tmp:
    tmp=Path(tmp); (tmp/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(tmp/'index'),GIT_OBJECT_DIRECTORY=str(tmp/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    before=apply(old)
    assert before==prior['effectiveTree'] and paths(base)==sorted(prior['files'])
    lines=[]
    for p in extra:
        blob=git('hash-object','-w','--stdin',data=Path(p).read_bytes()).decode().strip()
        lines.append('100644 '+blob+'\t'+p+'\n')
    git('update-index','--index-info',data=''.join(lines).encode())
    after=val('write-tree')
    proof['effectiveTree']=after
    assert paths(base)==files and paths(before)==extra
    compare(files)
    for anchor,name in [(base,'mesh-full.patch'),(before,'mesh-increment.patch')]:
        data=git('diff','--cached','--binary','--full-index','--no-ext-diff','--no-textconv',anchor)
        assert data.isascii() and data.endswith(b'\n')
        for token in (b'/Users/',b'node_modules/',b'.entire/',b'Football-phase1.',b'GIT binary patch'):
            assert token not in data,token
        p=M/name
        confirm(p,data)
        ref=val('rev-parse',anchor+'^{tree}')
        assert apply(p,True)==ref
        git('read-tree',base)
        if anchor==before: assert apply(old)==before
        assert apply(p)==after
        assert paths(base)==files and paths(before)==extra
        compare(files)
        proof['patches'][name]=dict(sha256=sha(data),bytes=len(data),anchor=ref,appliesTo=after,reversesTo=ref)
        print(name,proof['patches'][name])
for name in ['GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']:env.pop(name,None)
assert not git('diff','--name-only',base) and not git('diff','--cached','--name-only')
for name in proof['patches']:git('apply','--check','--reverse','--whitespace=error-all',str(M/name))
confirm(M/'patch-proof.json',(json.dumps(proof,indent=2)+'\n').encode())
print('Rechecked both routes and reversals against',len(files),'working files,',len(extra),'new.')
