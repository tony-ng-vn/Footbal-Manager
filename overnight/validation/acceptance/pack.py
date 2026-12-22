"""Build local deliverables entirely in temporary Git state and verify both orders."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import tempfile

A = Path(__file__).resolve().parent
V = A.parent
D = V.parent
X = Path(os.environ['X'])
P = Path('research/phase1/validation')
K = P/'acceptance'
base = "fa0d8af952a83b95c6d4e3617247448be6d6aa90"
legacy = V/'validation.patch'
joint = D/'Joint.patch'
sha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(joint.read_bytes()) == "9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7"
assert sha(legacy.read_bytes()) == "59df34f7665ae619c0764cd59fe2f7efc131e3ddfd4420cc555d0ad27fe5207d"
env = dict(os.environ, GIT_OPTIONAL_LOCKS='0', GIT_PAGER='cat')
def git(*args, valid=(0,)):
    proc = subprocess.run(['git','-c','index.threads=1','-c','core.fsmonitor=false', *args],
                          env=env, stdout=subprocess.PIPE)
    if proc.returncode not in valid:
        raise RuntimeError((args, proc.returncode))
    return proc.stdout
def obj(*args):
    return git(*args).decode().strip()
def save(filename, raw):
    path = A/filename
    if not path.exists():
        with path.open('xb') as dst:
            dst.write(raw)
    assert path.read_bytes() == raw
    return path
def apply(path, undo=False):
    opts = ['--cached','--whitespace=error-all'] + (['--reverse'] if undo else [])
    git('apply', '--check', *opts, path)
    git('apply', *opts, path)
    git('diff','--cached','--check',base)
    return obj('write-tree')
def reset():
    git('read-tree',base)
def paths():
    return set(git('diff','--cached','--name-only',base).decode().splitlines())
assert obj('rev-parse','HEAD') == base
original_tree = obj('rev-parse',base+'^{tree}')
objects = Path(obj('rev-parse','--git-common-dir')).resolve()/'objects'
prior = sorted([*P.glob('*.ts'),P/'README.md'])
fresh = sorted([*K.glob('*.py'),*K.glob('*.mjs'),K/'README.md', K/'joint-freeze.json'])
assert set(fresh) == set(K.iterdir()) and len(prior) == 11
names = prior + fresh
fitness = json.loads((D/'receipts/joint-freeze.json').read_text())
expected_joint = set(fitness['after'])
assert (K/'joint-freeze.json').read_bytes() == (D/'receipts/joint-freeze.json').read_bytes()
assert all(p.read_bytes().isascii() for p in fresh)
assert all(b'/Users/' not in p.read_bytes() for p in fresh)
with tempfile.TemporaryDirectory(dir=X.parent) as tmp:
    scratch = Path(tmp)
    (scratch/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(scratch/'index'), GIT_OBJECT_DIRECTORY=str(scratch/'objects'),
               GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    pieces = []
    for p in fresh:
        addition = git('diff','--no-index','--binary','--full-index','--no-ext-diff','--','/dev/null',p,valid=(1,))
        assert addition.startswith(f'diff --git a/{p} b/{p}'.encode())
        pieces.append(addition)
    exercise = save('only-new-tests.patch',b''.join(pieces))
    tests = save('validation.patch', legacy.read_bytes()+exercise.read_bytes())
    increment = save('after-Joint.patch',tests.read_bytes())
    full = save('full.patch',joint.read_bytes()+increment.read_bytes())
    assert b'/Users/' not in tests.read_bytes()
    reset()
    standalone_tree = apply(tests)
    assert paths() == set(map(str,names))
    for p in names:
        assert git('show',':'+str(p)) == p.read_bytes()
    assert apply(tests,True) == original_tree
    apply(legacy)
    assert apply(exercise) == standalone_tree
    reset()
    joint_tree = apply(joint)
    assert joint_tree == json.loads((A/'extract.json').read_text())['jointTree']
    combined_tree = apply(increment)
    assert paths() == expected_joint | set(map(str,names))
    assert apply(increment,True) == joint_tree
    assert apply(joint,True) == original_tree
    assert apply(full) == combined_tree
    for p in names:
        assert git('show',':'+str(p)) == p.read_bytes()
    for p,h in fitness['after'].items():
        assert sha(git('show',':'+p)) == h
    target = X.parent/'reconstructed'
    if not target.exists():
        git('checkout-index','--prefix='+str(target)+'/', '--',*map(str,names))
    assert all((target/p).read_bytes()==p.read_bytes() for p in names)
    assert apply(full,True) == original_tree
    result = dict(base=base,standalone=standalone_tree,combined=combined_tree,joint=joint_tree,reverse=original_tree,
                  files=dict(legacy=len(prior),fresh=len(fresh),joint=len(expected_joint)),
                  sources={str(p):sha(p.read_bytes()) for p in names},
                  patches={p.name:dict(bytes=p.stat().st_size,sha256=sha(p.read_bytes())) for p in
                           (exercise, tests, increment, full)})
    print(json.dumps(result,indent=2))
