"""Construct and validate both routes without touching the live Git index or object store."""
from pathlib import Path
import os, subprocess, json, hashlib, tempfile, sys
D=Path(__file__).parent.resolve()
O=D.parent
P=Path('research/phase1/transfer')
L=P.with_name('later')
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
previous=json.loads((D/'previous.json').read_text())
digest=lambda b:hashlib.sha256(b).hexdigest()
def git(*args,data=None):
    return subprocess.run(['git','-c','index.threads=1','-c','pack.threads=1','-c','core.fsmonitor=false','-c','core.autocrlf=false',*args],
        input=data,env=env,check=True,stdout=subprocess.PIPE).stdout
value=lambda *args:git(*args).decode('ascii').strip()
def ensure(p,b):
    if p.exists(): assert p.read_bytes()==b,p
    else:
        assert '--verify' not in sys.argv
        with p.open('xb') as f:f.write(b)
def apply(p,reverse=False):
    flags=['--cached','--whitespace=error-all']+(['--reverse'] if reverse else [])+[str(p)]
    git('apply','--check',*flags)
    git('apply',*flags)
    return value('write-tree')
def compare(names):
    encoded=''.join(':'+p+'\n' for p in names).encode()
    body=git('cat-file','--batch',data=encoded)
    for p in names:
        line,body=body.split(b'\n',1)
        n=int(line.split()[-1])
        assert body[:n]==Path(p).read_bytes(),p
        body=body[n+1:]
    assert not body
def changed(tree):
    assert not git('diff','--cached','--check',tree)
    return sorted(value('diff','--cached','--name-only',tree).splitlines())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert value('rev-parse','HEAD')==base
assert not git('diff','--name-only',base) and not git('diff','--cached','--name-only')
old=O/'transfer.patch'
assert digest(old.read_bytes())==previous['archive']['transfer.patch']=='3558b872a556a585ef0950982725fa45eb77d648d4d45b7a10b0aa51f20487a8'
names=sorted(previous['sources'])
for p in names: assert digest(Path(p).read_bytes())==previous['sources'][p] and Path(p).is_relative_to(P)
lab=sorted(str(p) for p in L.rglob('*') if p.is_file())
assert len(lab)==21 and all(p.endswith(('.mjs','.md')) and not Path(p).is_symlink() for p in lab)
assert str(L/'later.test.mjs') in lab
sources={p:digest(Path(p).read_bytes()) for p in lab}
allnames=sorted(names+lab)
objects=Path(value('rev-parse','--git-path','objects')).resolve()
proof=dict(base=base,baseTree=value('rev-parse',base+'^{tree}'),priorSha256=digest(old.read_bytes()),priorFiles=len(names),
  newFiles=len(lab),effectiveSha256=digest(json.dumps({**previous['sources'],**sources},sort_keys=True,separators=(',',':')).encode()),patches={})
with tempfile.TemporaryDirectory(prefix='check-',dir=D) as tmp:
    tmp=Path(tmp); (tmp/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(tmp/'index'),GIT_OBJECT_DIRECTORY=str(tmp/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    before=apply(old)
    assert changed(base)==names
    compare(names)
    lines=[]
    for p in lab:
        blob=git('hash-object','-w','--stdin',data=Path(p).read_bytes()).decode().strip()
        lines.append('100644 '+blob+'\t'+p+'\n')
    git('update-index','--index-info',data=''.join(lines).encode())
    after=value('write-tree')
    proof.update(afterTransferTree=before,effectiveTree=after)
    assert changed(base)==allnames and changed(before)==lab
    compare(allnames)
    for anchor,name in [(base,'later-full.patch'),(before,'later-increment.patch')]:
        body=git('diff','--cached','--binary','--full-index','--no-ext-diff','--no-textconv',anchor)
        assert body.isascii() and body.endswith(b'\n')
        for needle in (b'/Users/',b'node_modules/',b'GIT binary patch',b'.entire/',b'Football-phase1.'):
            assert needle not in body,needle
        p=D/name
        ensure(p,body)
        expected=value('rev-parse',anchor+'^{tree}')
        assert apply(p,True)==expected
        git('read-tree',base)
        if anchor==before:assert apply(old)==before
        assert apply(p)==after
        assert changed(base)==allnames and changed(before)==lab
        compare(allnames)
        proof['patches'][name]=dict(sha256=digest(body),bytes=len(body),anchor=expected,appliesTo=after,reversesTo=expected)
    print('Strict whitespace, both application routes, both reversals and every effective byte passed.')
for k in ('GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES'):env.pop(k,None)
assert not git('diff','--name-only',base) and not git('diff','--cached','--name-only')
for name in proof['patches']: git('apply','--check','--reverse','--whitespace=error-all',str(D/name))
ensure(D/'patch-proof.json',(json.dumps(proof,indent=2)+'\n').encode())
print(json.dumps(proof))
