"""Produce and check the three alternative source patches without touching the real index."""
from pathlib import Path
import hashlib,json,os,subprocess,tempfile
root=Path.cwd()
out=Path(__file__).resolve().parent
lab=Path('research/phase1/stance')
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
prereq=out.parent/'skinned.patch'
frozen=prereq.read_bytes()
feet=(out.parents[1]/'feet'/'follow-through'/'feet.patch').read_bytes()
def sha(blob):
    return hashlib.sha256(blob).hexdigest()
assert sha(frozen)=='f4f94fee9298cdd667ff3d6849989cf4a6aa241c5fbd6491b2ce6b1fa8648abb'
assert sha(feet)=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
assert frozen.startswith(feet) and frozen.count(b'diff --git ')==29 and feet.count(b'diff --git ')==11
def git(*args):
    return subprocess.check_output(['git',*args])
assert git('rev-parse','HEAD').decode().strip()==base
original=git('diff','--cached','--raw')
objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
hook='src/body/animation.ts'
names=sorted(str(p) for p in lab.iterdir() if p.is_file())
assert all(p.endswith(('.mjs','.py','.md')) for p in names)
names+=[hook]
compact=[hook,str(lab/'stride.mjs'),str(lab/'core.test.mjs')]
assert all((root/p).stat().st_size<24000 and (root/p).read_bytes().isascii() for p in names)
inc=out/'stance-increment.patch'
full=out/'stance.patch'
core=out/'stance-core.patch'
with tempfile.TemporaryDirectory(prefix='patch-',dir=out) as d:
    d=Path(d)
    (d/'objects').mkdir()
    os.environ.update(GIT_INDEX_FILE=str(d/'index'),GIT_OBJECT_DIRECTORY=str(d/'objects'),
                      GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    git('add','--',*names)
    git('diff','--cached','--check',base)
    def build(paths):
        patch=git('diff','--cached','--no-renames','--binary','--full-index',base,'--',*paths)
        assert patch.count(b'diff --git ')==len(paths)
        assert all(s not in patch for s in (b'/Users/',b'Football-phase1.',b'node_modules/',b'file:///',b'GIT binary patch'))
        return patch
    inc.write_bytes(build(names))
    core.write_bytes(build(compact))
    full.write_bytes(frozen+inc.read_bytes())
    def load(file,reverse=False):
        for options in [['--check'],[]]:
            git('apply','--cached','--whitespace=error-all',*(['--reverse'] if reverse else []),*options,file)
    def empty():
        assert not git('diff','--cached','--name-only',base)
    def state(paths):
        git('diff','--cached','--check',base)
        files=git('diff','--cached','--name-only',base).decode().splitlines()
        assert len(files)==29+len(paths)
        assert all(p in paths or p.startswith(('research/phase1/feet/','research/phase1/skinned/')) or
                   p=='src/body/controller.ts' for p in files)
        assert not git('diff','--name-only','--',*files)
        contents={p:sha((root/p).read_bytes()) for p in files}
        for p in paths:
            assert sha(git('show',':'+p))==contents[p]
        return git('write-tree').decode().strip(),contents
    git('read-tree',base)
    load(full)
    tree,files=state(names)
    git('apply','--reverse','--check','--whitespace=error-all',full)
    load(full,True)
    empty()
    load(prereq)
    previous,prior=state([])
    for p in prior:
        assert sha(git('show',':'+p))==prior[p]
    load(core)
    coretree,_=state(compact)
    load(core,True)
    assert state([])==(previous,prior)
    load(inc)
    assert (tree,files)==state(names)
    git('apply','--reverse','--check','--whitespace=error-all',inc)
    load(inc,True)
    assert state([])==(previous,prior)
    load(prereq,True)
    empty()
    for var in ['GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']:
        del os.environ[var]
assert original==git('diff','--cached','--raw')
patches={}
for p in [full,inc,core]:
    blob=p.read_bytes()
    patches[p.name]=dict(bytes=len(blob),files=blob.count(b'diff --git '),sha256=sha(blob))
assert full.read_bytes()==frozen+inc.read_bytes()
info=dict(base=base,tree=tree,priorTree=previous,coreTree=coretree,feet=sha(feet),skinned=sha(frozen),patches=patches,
          unchangedRealIndex=True,exactPrerequisites=True,strictForwardAndReverse=True,identicalTrees=True)
print(json.dumps(info,indent=2))
(out/'patch-audit.json').write_text(json.dumps({**info,'fileDigests':files},indent=2)+'\n')
