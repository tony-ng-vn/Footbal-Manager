"""Use the exchange for Git objects and the index. Never stage the worktree."""
import hashlib,json,os,subprocess,tempfile
from pathlib import Path
out=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
lab=Path('research/phase1/gather')
paths=sorted(lab.iterdir())
assert all(f.is_file() and not f.is_symlink() and f.suffix in {'.md','.py','.ts'} for f in paths)
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*cmd):
    return subprocess.check_output(['git','-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',*cmd],env=env)
assert git('rev-parse','HEAD').strip().decode()==base
assert not git('diff','--name-only',base,'--','src')
tree=git('rev-parse',base+'^{tree}').strip()
primary=git('rev-parse','--path-format=absolute','--git-path','objects').decode().strip()
with tempfile.TemporaryDirectory(dir=out) as temp:
    folder=Path(temp)
    (folder/'objects').mkdir()
    env.update(GIT_OBJECT_DIRECTORY=str(folder/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=primary,
               GIT_INDEX_FILE=str(folder/'index'))
    git('read-tree',base)
    git('add','--',*paths)
    git('diff','--cached','--check',base)
    data=git('diff','--cached','--binary','--no-ext-diff','--full-index',base,'--',*paths)
    assert data.count(b'diff --git ')==len(paths) and b'/Users/' not in data and data.isascii()
    target=folder/'gather.patch'
    target.write_bytes(data)
    git('read-tree',base)
    git('apply','--cached','--check',target)
    git('apply','--cached',target)
    git('diff','--cached','--check',base)
    assert git('diff','--cached','--name-only',base).decode().splitlines()==list(map(str,paths))
    assert not git('diff','--no-ext-diff','--exit-code','--',*paths)
    locked=json.loads((out/'locked.json').read_text())['frozen']['files']
    assert all(hashlib.sha256(git('show',':'+key)).hexdigest()==v for key,v in locked.items())
    new=git('write-tree').strip()
    git('apply','--cached','--check','--reverse',target)
    git('apply','--cached','--reverse',target)
    assert git('write-tree').strip()==tree
    dest=out/target.name
    if dest.exists():assert dest.read_bytes()==data
    else:target.rename(dest)
    print(json.dumps(dict(base=base,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),forward=True,
        matchesWorktree=True,frozenFiles=len(locked),cleanReverse=True,originalTree=tree.decode(),
        patchedTree=new.decode(),paths=list(map(str,paths))),indent=2))
