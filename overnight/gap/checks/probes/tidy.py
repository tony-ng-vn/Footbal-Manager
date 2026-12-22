"""Remove only this generator's disposable copies after byte checks."""
import os, json, hashlib
from pathlib import Path
g=Path(os.environ["G"])
page=g/'Where is the boot.html'
e=json.loads((g/'evidence.json').read_text())
assert hashlib.sha256(page.read_bytes()).hexdigest()==e['html']['sha256']
for name,sha in [('complete','0be4c133ce3eba9510ca6b8d1ab80b0258a15ed801b5a8816ddbb790fc3b1ade'),
                 ('standalone',e['html']['sha256'])]:
    folder=g/name
    assert not folder.is_symlink()
    assert hashlib.sha256((folder/page.name).read_bytes()).hexdigest()==sha
    assert json.loads((folder/'evidence.json').read_text())['html']['sha256']==sha
    for mode in ('stock','gait','noEvents'):
        frame=folder/'checks'/(mode+'.png')
        assert frame.read_bytes()==(g/'checks'/frame.name).read_bytes()
        frame.unlink()
    (folder/'checks').rmdir()
    (folder/page.name).unlink()
    (folder/'evidence.json').unlink()
    folder.rmdir()
for file in ('draft.html','clear.html','empty.html','scale-proof.html','details.html'):
    path=g/file
    assert not path.is_symlink() and path.read_bytes().startswith(b'<!doctype html>')
    path.unlink()
cache=g/'work.gz'
assert not cache.is_symlink() and cache.read_bytes().startswith(b'\x1f\x8b')
cache.unlink()
probes=g/'checks'/'probes'
probes.mkdir()
for name in ('frames.mjs','style.mjs','promote.py','tidy.py'):
    (g/name).rename(probes/name)
print('Removed intermediate copies and cache. Archived four trial scripts.')
