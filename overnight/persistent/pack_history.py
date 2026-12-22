"""Lossless archive of the superseded observations. Refuses to replace an earlier run."""
from pathlib import Path
import tarfile,hashlib,re,os,shutil
o=Path(__file__).resolve().parent
backup=Path('artifacts/phase1/persistent/early-files')
arc=o/'development.tar.xz'
extra=set('cycle capture.mjs highlights.py panel iterate snapshot.sh contrast compare.py inspect.py inspect-pair.mjs forces.py force-trace.mjs force9.jsonl tables.txt readout.txt pressure-test.txt pressure-test-resolved.txt red.txt'.split())
def historical(p):
    return p.name in extra or p.name=='trials' or bool(re.match(r'^(r[0-9]+-|red-)',p.name))
original=sorted(p for p in o.iterdir() if historical(p))
members=sorted(p for entry in original for p in (entry.rglob('*') if entry.is_dir() else [entry]) if p.is_file())
def digest(b):return hashlib.sha256(b).hexdigest()
expected={str(p.relative_to(o)):digest(p.read_bytes()) for p in members}
assert not arc.exists() and not backup.exists() and len(members)>200
assert all(not p.is_symlink() for p in members)
with tarfile.open(arc,'x:xz',preset=2,format=tarfile.GNU_FORMAT) as f:
    for p in members:f.add(p,str(p.relative_to(o)),recursive=False)
with tarfile.open(arc,'r:xz') as f:
    checked={x.name:digest(f.extractfile(x).read()) for x in f if x.isfile()}
assert expected==checked
with (o/'HISTORY.sha256').open('x') as f:
    for k,v in expected.items():print(v+'  '+k,file=f)
print(len(members),'development records',sum(p.stat().st_size for p in members),'bytes to',arc.stat().st_size,'archive bytes')
backup.mkdir()
for p in original:shutil.move(p,backup/p.name)
assert all(digest((backup/k).read_bytes())==v for k,v in expected.items())
print('Archive and relocated originals agree byte-for-byte.')
