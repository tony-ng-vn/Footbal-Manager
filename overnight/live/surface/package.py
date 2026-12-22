"""Test both portable patch routes in a private Git index and disposable object directory."""
import hashlib,json,os,subprocess,tempfile
from pathlib import Path
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
out=Path(__file__).resolve().parent
p=out.parent.parent
live=p/'live/live.patch'
shoe=p/'shoe/shoe-increment.patch'
sources=Path('research/phase1/surface')
full=out/'surface.patch'
extra=out/'surface-increment.patch'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(f):return sha(Path(f).read_bytes())
def git(*args,env=None,data=None):
    return subprocess.check_output(['git','-c','core.fsmonitor=false','-c','core.pager=cat',*args],env=env,input=data)
def saved(path,b):
    if path.exists():assert path.read_bytes()==b,path
    else:
        with path.open('xb') as f:f.write(b)
def state():
    index=Path(git('rev-parse','--git-path','index').decode().strip())
    return [git('rev-parse','HEAD').decode().strip(),git('branch','--show-current').decode().strip(),
        git('diff','--cached','--raw'),git('diff','--name-only','HEAD'),digest(index)]
def description(f):
    data=f.read_bytes()
    return dict(files=sum(line.startswith(b'diff --git ') for line in data.splitlines()),bytes=len(data),sha256=sha(data))
before=state()
assert before[0]==base and not before[2] and before[3]==b'src/body/controller.ts\n'
assert digest(live)=='7a4871797f0c3989b432dbbe5ba506e9a73f2e38b69afd1452d36750dc8dbeb3'
assert digest(shoe)=='c9bde4371c626f519eaa732ade96c7a2bf2b2778b0a35a36ca0c9e8e3bc8e2ca'
frozen=json.loads((out/'freeze.json').read_text())
inherited=frozen['inherited']
new=sorted(str(path) for path in sources.iterdir())
assert len(new)==24 and all(Path(f).is_file() and not Path(f).is_symlink() and
    Path(f).suffix in ['.md','.mjs','.css','.html'] for f in new)
assert len(inherited)==121 and not set(new)&set(inherited)
allNames=sorted(list(inherited)+new)
blobs={name:digest(name) for name in allNames}
assert all(blobs[name]==value for name,value in inherited.items())
expected=frozen['source']|{str(sources/'index.html'):json.loads((out/'packaging.json').read_text())['creditedTemplate']}
assert all(blobs[name]==value for name,value in expected.items())
assert sorted(set(new)-set(expected))==[str(sources/'README.md'),str(sources/'bounds.mjs')]
objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
with tempfile.TemporaryDirectory(prefix='index-',dir=out) as folder:
    d=Path(folder);(d/'objects').mkdir()
    env=dict(os.environ,GIT_INDEX_FILE=str(d/'index'),GIT_OBJECT_DIRECTORY=str(d/'objects'),
      GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    def run(*a,data=None):return git(*a,env=env,data=data)
    def tree():return run('write-tree').decode().strip()
    def apply(f,undo=False):
        parts=['apply','--cached','--whitespace=error-all']
        if undo:parts.append('--reverse')
        run(*parts,'--check',f)
        run(*parts,f)
    def verify(origin,names):
        run('diff','--cached','--check',origin)
        assert run('diff','--cached','--name-only',origin).decode().splitlines()==names
        assert not run('diff','--name-only','--',*names)
        batch=run('cat-file','--batch',data=''.join(':'+name+'\n' for name in names).encode())
        for name in names:
            head,batch=batch.split(b'\n',1)
            digest,kind,size=head.split()
            assert kind==b'blob'
            n=int(size)
            assert sha(batch[:n])==blobs[name],name
            assert batch[n:n+1]==b'\n'
            batch=batch[n+1:]
        assert batch==b''
    def emit(origin,names,f):
        verify(origin,names)
        b=run('diff','--cached','--binary','--full-index','--no-color','--no-renames','--no-ext-diff',origin)
        headers=[line for line in b.splitlines() if line.startswith(b'diff --git ')]
        assert headers==[('diff --git a/'+name+' b/'+name).encode() for name in names]
        for probe in [b'/Users/',b'/home/',b'/private/',b'Football-phase1.',b'GIT binary patch',
             b'file:///',b'node_modules/.pnpm/',b' .entire/']:
            assert probe not in b,probe
        assert b.isascii() and b'\r' not in b
        saved(f,b)
        run('apply','--check','--reverse','--whitespace=error-all',f)
    run('read-tree',base)
    initial=tree()
    apply(live)
    assert tree()==json.loads((p/'live/patch-audit.json').read_text())['finalTree']
    apply(shoe)
    union=tree()
    verify(base,sorted(inherited))
    run('add','--',*new)
    final=tree()
    emit(base,allNames,full)
    emit(union,new,extra)
    assert not run('diff','--cached',union,'--','src')
    run('read-tree',base)
    apply(full)
    assert tree()==final
    verify(base,allNames)
    apply(full,True)
    assert tree()==initial
    apply(live)
    apply(shoe)
    assert tree()==union
    apply(extra)
    assert tree()==final
    verify(base,allNames)
    verify(union,new)
    apply(extra,True)
    assert tree()==union
    apply(shoe,True)
    apply(live,True)
    assert tree()==initial and not run('diff','--cached','--name-only',base)
assert state()==before
report=dict(base=base,branch=before[1],baseTree=initial,unionTree=union,finalTree=final,
    inherited=len(inherited),added=len(new),incrementSourceChanges=0,
    prerequisites={f.name:description(f) for f in [live,shoe]},
    patches={f.name:description(f) for f in [full,extra]},verifiedBytes=len(allNames),
    strictWhitespace=True,forwardReverse=True,sameTree=True,indexUnchanged=True)
saved(out/'patch-audit.json',(json.dumps(dict(report,files=blobs),indent=2)+'\n').encode())
print(json.dumps(report))
