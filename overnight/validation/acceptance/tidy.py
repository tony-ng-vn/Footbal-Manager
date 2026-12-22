"""Remove only the exact duplicate, isolated exports made by this validation cycle."""
import hashlib
import json
import os
from pathlib import Path

A=Path(__file__).resolve().parent
x=Path(os.environ['X'])
d=x.parent
assert d.parent == Path.cwd()/'artifacts'/'phase1-validation'
assert d.name=='acceptance.KoZBGgEg' and x.name=='inputs' and str(x)==(A/'extract.path').read_text().strip()
assert d.resolve()==d and x.resolve()==x and not d.is_symlink()
assert json.loads((A/'offline.json').read_text())['reportsIdentical']
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
expected={}
for name in ['stock','joint']:
    expected[x/(name+'.json')]=sha(A/(name+'.json'))
    for file,sig in json.loads((A/(name+'.json')).read_text()).items(): expected[x/name/file]=sig
    for file,sig in json.loads((A/'checkpoints.json').read_text()).items(): expected[x/name/file]=sig
expected[x/'red/package.json']=expected[x/'stock/package.json']
for file,sig in json.loads((A.parent.parent/'receipts/joint-freeze.json').read_text())['after'].items():
    if file.startswith('tests/'):expected[x/'red'/file]=sig
for file,sig in json.loads((A/'pack.json').read_text())['sources'].items():
    expected[d/'reconstructed'/file]=sig
symlink=x/'red/src'
assert symlink.is_symlink() and os.readlink(symlink)=='../stock/src'
allpaths=list(d.rglob('*'))
assert set(p for p in allpaths if p.is_symlink())=={symlink}
assert set(p for p in allpaths if p.is_file())==set(expected)
for p,sig in expected.items():
    assert p.resolve()==p and sha(p)==sig
dirs=sorted((p for p in allpaths if not p.is_symlink() and p.is_dir()),key=lambda p:-len(p.parts))
assert all(any(p in f.parents for f in expected) for p in dirs)
for f in expected:f.unlink()
symlink.unlink()
for p in dirs:p.rmdir()
d.rmdir()
print('Removed',len(expected),'verified temporary duplicates and one private link. Preserved validator, original inputs and all measurements.')
