"""A private Git index and object store. No checkout, commit or shared index change."""
from pathlib import Path
from contextlib import contextmanager
from hashlib import sha256
import os, subprocess, tempfile
out=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
enc=out.parent/'encounter/encounter.patch'
duel=out.parent/'duel/duel.patch'
prereqs={enc:'357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750',
         duel:'b6b24bc5977e4957bfc6808d370cc8dd8b351a47cdb383c5b9fb377eabf90e7b'}
shared='research/phase1/encounter/seek.mjs'
edits=sorted(['research/phase1/encounter/starts.mjs','research/phase1/duel/surface.mjs'])
def digest(b):return sha256(b).hexdigest()
def git(*args,env=None):
    return subprocess.check_output(['git','-c','core.fsmonitor=false','-c','core.pager=cat',*args],env=env)
def state():
    return [git('rev-parse','HEAD').strip().decode(),git('branch','--show-current').strip().decode(),
        git('diff','--cached','--raw'),git('diff','--name-only','HEAD'),
        digest(Path(git('rev-parse','--git-path','index').decode().strip()).read_bytes())]
def apply(run,path,reverse=False):
    args=['apply','--cached','--whitespace=error-all']
    if path==duel:args.append('--exclude='+shared)
    if reverse:args.append('--reverse')
    run(*args,'--check',path)
    run(*args,path)
@contextmanager
def frozen():
    before=state()
    assert before[0]==base and before[2]==b'' and before[3]==b'src/body/controller.ts\n',before[:4]
    for p,h in prereqs.items():assert digest(p.read_bytes())==h
    objects=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
    with tempfile.TemporaryDirectory(dir=out,prefix='private-') as d:
        root=Path(d); (root/'objects').mkdir()
        env=dict(os.environ,GIT_INDEX_FILE=str(root/'index'),GIT_OBJECT_DIRECTORY=str(root/'objects'),
            GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
        def run(*args):return git(*args,env=env)
        run('read-tree',base)
        for p in prereqs:apply(run,p)
        run('diff','--cached','--check',base)
        names=run('diff','--cached','--name-only',base).decode().splitlines()
        assert len(names)==71 and shared in names
        assert run('diff','--name-only','--',*names).decode().splitlines()==edits
        union=run('write-tree').strip().decode()
        yield run,names,union
    assert before==state(), 'The original branch or index changed'
