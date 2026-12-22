"""Build and apply both delivery patches in a private index and object directory."""
from pathlib import Path
import hashlib,json,os,subprocess,tempfile
root=Path.cwd()
out=Path(__file__).resolve().parent
lab=Path('research/phase1/release')
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
prereq=out.parent/'stance'/'stance.patch'
frozen=prereq.read_bytes()
audit=json.loads((prereq.parent/'patch-audit.json').read_text())
old=(out.parent/'skinned.patch').read_bytes()
feet=(out.parents[1]/'feet'/'follow-through'/'feet.patch').read_bytes()
def sha(data):
    return hashlib.sha256(data).hexdigest()
assert sha(feet)=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
assert sha(old)=='f4f94fee9298cdd667ff3d6849989cf4a6aa241c5fbd6491b2ce6b1fa8648abb'
assert sha(frozen)=='b33c7542b212bbea9d9b54be05d923e0d285bcb53a61cd8bd1d90c131bac2230'
assert frozen.startswith(old) and old.startswith(feet)
assert [x.count(b'diff --git ') for x in (feet,old,frozen)]==[11,29,65]
assert audit['base']==base and len(audit['fileDigests'])==65
for file,expected in audit['fileDigests'].items():
    assert sha(Path(file).read_bytes())==expected,file
def git(*args):
    return subprocess.check_output(['git',*args])
assert git('rev-parse','HEAD').decode().strip()==base
index_path=Path(git('rev-parse','--git-path','index').decode().strip()).resolve()
def index_state():
    return sha(index_path.read_bytes()),git('diff','--cached','--raw')
original=index_state()
objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
names=sorted(str(p) for p in lab.iterdir())
assert all(p.endswith(('.mjs','.md','.m','.css','.html','.sh')) for p in names)
assert all(Path(p).is_file() and not Path(p).is_symlink() and Path(p).stat().st_size<24000 and
           Path(p).read_bytes().isascii() for p in names)
assert '__MODULE__' in (lab/'view.html').read_text()
assert set(names)==set(git('ls-files','--others','--exclude-standard','--',lab).decode().splitlines())
inc=out/'stance-release-increment.patch'
full=out/'stance-release.patch'
with tempfile.TemporaryDirectory(prefix='patch-',dir=out) as folder:
    folder=Path(folder)
    (folder/'objects').mkdir()
    os.environ.update(GIT_INDEX_FILE=str(folder/'index'),GIT_OBJECT_DIRECTORY=str(folder/'objects'),
                      GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    git('add','--',*names)
    git('diff','--cached','--check',base)
    patch=git('diff','--cached','--no-renames','--binary','--full-index',base,'--',*names)
    assert patch.count(b'diff --git ')==len(names)
    for token in [b'/Users/',b'Football-phase1.',b'node_modules/',b'file:///',b'GIT binary patch']:
        assert token not in patch,token
    inc.write_bytes(patch)
    full.write_bytes(frozen+patch)
    def load(file,reverse=False):
        for extra in [['--check'],[]]:
            git('apply','--cached','--whitespace=error-all',*(['--reverse'] if reverse else []),*extra,file)
    def empty():
        assert not git('diff','--cached','--name-only',base)
        assert git('write-tree').strip()==git('rev-parse',base+'^{tree}').strip()
    def state(new):
        git('diff','--cached','--check',base)
        files=git('diff','--cached','--name-only',base).decode().splitlines()
        assert set(files)==set(audit['fileDigests'])|set(new)
        assert not git('diff','--name-only','--',*files)
        contents={p:sha((root/p).read_bytes()) for p in files}
        return git('write-tree').decode().strip(),contents
    git('read-tree',base)
    load(full)
    tree,files=state(names)
    for p in names:
        assert sha(git('show',':'+p))==files[p]
    git('apply','--reverse','--check','--whitespace=error-all',full)
    load(full,True)
    empty()
    load(prereq)
    previous,prior=state([])
    assert previous==audit['tree'] and prior==audit['fileDigests']
    load(inc)
    assert state(names)==(tree,files)
    git('apply','--reverse','--check','--whitespace=error-all',inc)
    load(inc,True)
    assert state([])==(previous,prior)
    load(prereq,True)
    empty()
    for var in ['GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']:
        del os.environ[var]
assert index_state()==original
assert full.read_bytes()==frozen+inc.read_bytes()
patches={}
for path in [full,inc]:
    blob=path.read_bytes()
    patches[path.name]=dict(bytes=len(blob),files=blob.count(b'diff --git '),sha256=sha(blob))
summary=dict(base=base,tree=tree,priorTree=previous,feet=sha(feet),skinned=sha(old),stance=sha(frozen),
             patches=patches,realIndexSha256=original[0],unchangedRealIndex=True,
             exactPrerequisites=True,strictForwardAndReverse=True,identicalTrees=True)
print(json.dumps(summary,indent=2))
(out/'patch-audit.json').write_text(json.dumps({**summary,'fileDigests':files},indent=2)+'\n')
