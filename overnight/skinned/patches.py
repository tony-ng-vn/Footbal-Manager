"""Assemble and strictly check patches using a private index and loose-object store only."""
from pathlib import Path
import hashlib,json,os,subprocess,tempfile
root=Path.cwd()
out=Path(os.environ['O'])
lab=Path(os.environ['L'])
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
prereq=Path(os.environ['F'])/'feet.patch'
frozen=prereq.read_bytes()
assert hashlib.sha256(frozen).hexdigest()=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
assert len([s for s in frozen.splitlines() if s.startswith(b'diff --git ')])==11
outcomes={}
def git(*argv):
    return subprocess.check_output(['git',*argv])
assert git('rev-parse','HEAD').decode().strip()==base
original=git('diff','--cached','--raw')
objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
names=sorted(str(p) for p in lab.iterdir() if p.is_file())
assert len(names)==18 and all(p.endswith(('.mjs','.html','.css','.md')) for p in names)
assert all((root/p).stat().st_size<24000 and (root/p).read_bytes().isascii() for p in names)
inc=out/'skinned-increment.patch'
full=out/'skinned.patch'
with tempfile.TemporaryDirectory(prefix='patch-',dir=out) as d:
    d=Path(d)
    (d/'objects').mkdir()
    os.environ.update(GIT_INDEX_FILE=str(d/'index'),GIT_OBJECT_DIRECTORY=str(d/'objects'),
                      GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    git('add','--',*names)
    git('diff','--cached','--check',base)
    patch=git('diff','--cached','--no-renames','--binary','--full-index',base,'--',*names)
    assert patch.count(b'diff --git ')==len(names)
    assert all(s not in patch for s in (b'/Users/',b'Football-phase1.',b'node_modules/',b'file:///',b'GIT binary patch'))
    inc.write_bytes(patch)
    full.write_bytes(frozen+patch)
    def load(file):
        for options in [['--check'],[]]:
            git('apply','--cached','--whitespace=error-all',*options,file)
    def state():
        git('diff','--cached','--check',base)
        files=git('diff','--cached','--name-only',base).decode().splitlines()
        assert len(files)==29
        assert all(p in names or p.startswith('research/phase1/feet/') or p=='src/body/controller.ts' for p in files)
        assert not git('diff','--name-only','--',*files)
        contents={p:hashlib.sha256(git('show',':'+p)).hexdigest() for p in files}
        assert all(contents[p]==hashlib.sha256((root/p).read_bytes()).hexdigest() for p in files)
        return git('write-tree').decode().strip(),contents
    git('read-tree',base)
    load(full)
    tree,files=state()
    git('apply','--reverse','--check','--whitespace=error-all',full)
    git('read-tree',base)
    load(prereq)
    assert git('diff','--cached','--name-only',base).count(b'\n')==11
    load(inc)
    assert (tree,files)==state()
    git('apply','--reverse','--check','--whitespace=error-all',inc)
    git('apply','--cached','--reverse','--whitespace=error-all',inc)
    git('apply','--cached','--reverse','--whitespace=error-all',prereq)
    assert not git('diff','--cached','--name-only',base)
    for var in ['GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']:
        del os.environ[var]
assert original==git('diff','--cached','--raw')
for p in [full,inc]:
    blob=p.read_bytes()
    outcomes[p.name]=dict(bytes=len(blob),files=blob.count(b'diff --git '),sha256=hashlib.sha256(blob).hexdigest())
assert full.read_bytes().startswith(frozen)
info=dict(base=base,tree=tree,patches=outcomes,unchangedRealIndex=True,exactPrerequisite=True,strictForwardAndReverse=True,identicalTrees=True)
print(json.dumps(info,indent=2))
(out/'patch-audit.json').write_text(json.dumps({**info,'fileDigests':files},indent=2)+'\n')
