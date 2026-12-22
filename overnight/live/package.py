"""Reconstruct, compare and reverse both source routes without touching the actual Git index."""
from pathlib import Path
import json,os
from indexing import apply,base,digest,edits,frozen,git,out,prereqs,state
lab=Path(os.environ['F'])
files=sorted(str(p) for p in lab.iterdir())
assert len(files)==20 and all(Path(p).is_file() and not Path(p).is_symlink() and
    Path(p).suffix in ('.md','.mjs','.css','.html') for p in files)
full=out/'live.patch'
inc=out/'live-increment.patch'
def save(p,b):
    if p.exists(): assert p.read_bytes()==b, f'The prior file differs: {p}'
    else:
        with p.open('xb') as f:f.write(b)
def info(p):
    data=p.read_bytes()
    return dict(files=data.count(b'diff --git '),bytes=len(data),sha256=digest(data))
with frozen() as (run,old,union):
    assert union==json.loads((out/'evidence/stock-union.json').read_text())['tree']
    before=state()
    allfiles=sorted(files+old)
    changed=sorted(files+edits)
    blobs={name:digest(Path(name).read_bytes()) for name in allfiles}
    def tree():return run('write-tree').strip().decode()
    def verify(start,names):
        run('diff','--cached','--check',start)
        assert run('diff','--cached','--name-only',start).decode().splitlines()==names
        assert not run('diff','--name-only','--',*names)
    def allbytes():
        for name,sha in blobs.items():
            assert digest(run('show',':'+name))==sha,name
    def emit(file,start,names):
        verify(start,names)
        b=run('diff','--cached','--no-renames','--no-color','--no-ext-diff','--binary','--full-index',start)
        assert b.count(b'diff --git ')==len(names)
        assert b.isascii() and b'\r' not in b
        for probe in (b'/Users/',b'/home/',b'/private/',b'Football-phase1.',b'GIT binary patch',b'file:///',b'node_modules/.pnpm/'):
            assert probe not in b,probe
        assert all(name.startswith('research/phase1/') or name=='src/body/controller.ts' for name in names)
        save(file,b)
        run('apply','--reverse','--whitespace=error-all','--check',file)
    run('add','--',*changed)
    final=tree()
    emit(full,base,allfiles)
    emit(inc,union,changed)
    allbytes()
    assert not run('diff','--cached',union,'--','src')
    run('read-tree',base)
    apply(run,full)
    verify(base,allfiles)
    allbytes()
    assert tree()==final
    apply(run,full,True)
    assert tree()==git('rev-parse',base+'^{tree}').strip().decode()
    for p in prereqs:apply(run,p)
    assert tree()==union
    apply(run,inc)
    verify(union,changed)
    verify(base,allfiles)
    allbytes()
    assert tree()==final
    apply(run,inc,True)
    assert tree()==union
    for p in reversed(list(prereqs)):apply(run,p,True)
    assert not run('diff','--cached','--name-only',base)
    assert tree()==git('rev-parse',base+'^{tree}').strip().decode()
    assert before==state()
audit=dict(base=base,branch=before[1],frozenTree=union,finalTree=final,
    patches={p.name:info(p) for p in [full,inc]},predecessors={p.name:info(p) for p in prereqs},
    inherited=len(old),new=len(files),modifiedWithinUnion=edits,incrementTouchesGame=False,
    originalIndexUnchanged=True,strictForwardReverse=True,identicalSourceTrees=True,identicalFileBytes=True)
save(out/'patch-audit.json',(json.dumps(dict(audit,fileDigests=blobs),indent=2)+'\n').encode())
print(json.dumps(audit,indent=2))
