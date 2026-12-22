"""Strict patch proof using the assigned checkout, an isolated index and a disposable object store."""
import hashlib, json, os, subprocess, tempfile
from pathlib import Path

d,r,lab = (Path(os.environ[k]) for k in ('D','R','L'))
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
enc=r/'encounter/encounter.patch'
skin=r/'skinned/skinned-increment.patch'
sources={enc:'357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750',
         skin:'8ce4acdaf299a63756a0d301a3489ba6ad5d542e56b3a3f3988a75ff3f38c8cf'}
prereq={enc:['research/phase1/encounter/seek.mjs'],
        skin:['research/phase1/skinned/mesh.mjs','research/phase1/skinned/hardware.mjs']}
deps=sorted(sum(prereq.values(),[]))
files=sorted(str(p) for p in lab.iterdir())
assert len(files)==18 and all(Path(n).is_file() and not Path(n).is_symlink() and
                              n.endswith(('.mjs','.md','.css','.html')) for n in files)
allfiles=sorted(deps+files)
def sha(b):
    return hashlib.sha256(b).hexdigest()
for p,expected in sources.items(): assert sha(p.read_bytes())==expected
def git(*argv,env=None):
    return subprocess.check_output(['git','-c','core.fsmonitor=false',*argv],env=env)
def saved(p,b):
    if p.exists(): assert p.read_bytes()==b, f'Existing receipt differs: {p}'
    else: p.write_bytes(b)
def current():
    return (git('rev-parse','HEAD').strip().decode(),git('diff','--cached','--raw'),
            git('diff','--name-only','HEAD'),sha(Path(git('rev-parse','--git-path','index').decode().strip()).read_bytes()))
before=current()
assert before[0]==base and before[1]==before[2]==b''
objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
inc=d/'duel-increment.patch'
full=d/'duel.patch'
contents={n:sha(Path(n).read_bytes()) for n in allfiles}
with tempfile.TemporaryDirectory(prefix='verify-patches-',dir=d) as work:
    here=Path(work)
    (here/'objects').mkdir()
    env=dict(os.environ,GIT_INDEX_FILE=str(here/'index'),GIT_OBJECT_DIRECTORY=str(here/'objects'),
             GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    def g(*args): return git(*args,env=env)
    def apply(file,reverse=False,only=None):
        args=['apply','--cached','--whitespace=error-all']
        if reverse: args.append('--reverse')
        if only: args.extend('--include='+p for p in only)
        g(*args,'--check',file)
        g(*args,file)
    def state():
        g('diff','--cached','--check',base)
        names=g('diff','--cached','--name-only',base).decode().splitlines()
        assert names==allfiles
        assert not g('diff','--name-only','--',*names)
        for p in names:
            assert sha(g('show',':'+p))==contents[p]
        return g('write-tree').decode().strip()
    def emit(p,names):
        g('diff','--cached','--check',base)
        data=g('diff','--cached','--no-renames','--binary','--full-index',base,'--',*names)
        assert data.count(b'diff --git ')==data.count(b'new file mode 100644')==len(names)
        assert data.isascii() and b'\r' not in data
        assert all(v not in data for v in (b'/Users/',b'Football-phase1.',b'node_modules/',b'file:///',b'GIT binary patch'))
        saved(p,data)
    g('read-tree',base)
    g('add','--',*files)
    emit(inc,files)
    for p,names in prereq.items():
        apply(p,only=names)
    expected=state()
    emit(full,allfiles)
    for p in (full,inc):
        g('apply','--reverse','--check','--whitespace=error-all',p)
    g('read-tree',base)
    apply(full)
    assert state()==expected
    apply(full,reverse=True)
    assert not g('diff','--cached','--name-only',base)
    for p,names in prereq.items():
        apply(p,only=names)
    apply(inc)
    assert state()==expected
    apply(inc,reverse=True)
    for p,names in reversed(list(prereq.items())):
        apply(p,reverse=True,only=names)
    assert not g('diff','--cached','--name-only',base)
    # Test the small patch on the two complete predecessor sources too.
    for p in (enc,skin): apply(p)
    upstream=g('write-tree').decode().strip()
    for n in deps:
        assert sha(g('show',':'+n))==contents[n]
    apply(inc)
    assert g('diff','--cached','--name-only',upstream).decode().splitlines()==files
    g('diff','--cached','--check',upstream)
    for n in files:
        assert sha(g('show',':'+n))==contents[n]
    combined=g('write-tree').decode().strip()
    apply(inc,reverse=True)
    assert g('write-tree').decode().strip()==upstream
assert before==current()
def info(p):
    b=p.read_bytes()
    return dict(bytes=len(b),files=b.count(b'diff --git '),sha256=sha(b))
results=dict(base=base,branch=git('branch','--show-current').decode().strip(),standaloneTree=expected,
             patches={p.name:info(p) for p in (inc,full)},sourcePatches={p.name:info(p) for p in sources},
             exactDependencies=deps,unchangedRealIndex=True,unchangedTrackedFiles=True,
             strictForwardReverse=True,identicalStandaloneTrees=True,incrementOnCompletePredecessors=combined)
saved(d/'patch-audit.json',(json.dumps({**results,'fileDigests':contents},indent=2)+'\n').encode())
print(json.dumps(results,indent=2))
