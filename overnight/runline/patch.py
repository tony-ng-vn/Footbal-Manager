"""Package source in a private index and private object directory under the exchange."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

base = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
d = Path(__file__).resolve().parent
lab = Path('research/phase1/runline')
player = Path('src/small-match/player.ts')
files = [player, *sorted(lab.iterdir())]
assert all(p.suffix in ('.ts','.py','.md') and p.is_file() for p in files)
env = dict(os.environ, GIT_OPTIONAL_LOCKS='0')

def git(*args):
    return subprocess.check_output(['git', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', *args], env=env)

assert git('rev-parse','HEAD').decode().strip() == base
assert git('diff','--name-only',base,'--','src').decode().splitlines() == [str(player)]
tree = git('rev-parse', base+'^{tree}').strip()
source = git('rev-parse','--path-format=absolute','--git-path','objects').decode().strip()
log = {}
with tempfile.TemporaryDirectory(dir=d) as temp:
    tmp = Path(temp)
    (tmp/'objects').mkdir()
    env.update(GIT_OBJECT_DIRECTORY=str(tmp/'objects'), GIT_ALTERNATE_OBJECT_DIRECTORIES=source,
               GIT_INDEX_FILE=str(tmp/'index'))
    for name, paths in [('target', [player,lab/'target.ts']),('runline',files)]:
        git('read-tree',base)
        git('add','--',*paths)
        git('diff','--cached','--check',base)
        data = git('diff','--cached','--binary','--no-ext-diff','--full-index',base,'--',*paths)
        assert data.count(b'diff --git ')==len(paths) and b'/Users/' not in data
        patch = tmp/(name+'.patch')
        patch.write_bytes(data)
        git('read-tree',base)
        git('apply','--cached','--check',patch)
        git('apply','--cached',patch)
        git('diff','--cached','--check',base)
        assert git('diff','--cached','--name-only',base).decode().splitlines() == sorted(map(str,paths))
        assert not git('diff','--no-ext-diff','--exit-code','--',*paths)
        git('apply','--cached','--check','--reverse',patch)
        git('apply','--cached','--reverse',patch)
        assert git('write-tree').strip()==tree
        log[name] = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest(), files=list(map(str,paths)),
                         cleanApply=True, matchesWorktree=True, reverseTree=tree.decode())
        dest = d/patch.name
        if dest.exists():
            assert dest.read_bytes()==data
        else:
            patch.rename(dest)
print(json.dumps(dict(base=base, patches=log), indent=1))
