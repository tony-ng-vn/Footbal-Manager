"""Apply only the 30 new frozen shoe sources in the designated live checkout."""
from pathlib import Path
import os,json,hashlib,subprocess,re
p=Path(os.environ['P']); l=p/'live'; h=p/'shoe'
def git(*args):return subprocess.check_output(['git',*args]).decode().strip()
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base and not git('diff','--cached','--raw')
assert git('diff','--name-only','HEAD')=='src/body/controller.ts'
paths={'encounter/encounter.patch':'357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750',
 'duel/duel.patch':'b6b24bc5977e4957bfc6808d370cc8dd8b351a47cdb383c5b9fb377eabf90e7b',
 'live/live.patch':'7a4871797f0c3989b432dbbe5ba506e9a73f2e38b69afd1452d36750dc8dbeb3',
 'shoe/shoe.patch':'bded6b8b030a0d5597ca3491b8685976b35fac7e15131a49fa5af9b06e51078c',
 'shoe/shoe-increment.patch':'c9bde4371c626f519eaa732ade96c7a2bf2b2778b0a35a36ca0c9e8e3bc8e2ca',
 'live/Play the duel.html':'97a7f7e48b3f74d40d579a31383c10634c2b117d7e51eb4a81677aa66d0faf56'}
for path,v in paths.items():assert sha(p/path)==v,path
live=json.loads((l/'patch-audit.json').read_text())['fileDigests']
assert len(live)==91 and all(sha(f)==value for f,value in live.items())
inc=h/'shoe-increment.patch'
data=inc.read_text()
names=re.findall(r'^diff --git a/([^ ]+) b/',data,re.M)
assert len(names)==len(set(names))==data.count('new file mode 100644')==30
assert all(f.startswith('research/phase1/shoe/') and not os.path.lexists(f) for f in names)
assert not Path('research/phase1/shoe').exists()
git('apply','--check','--whitespace=error-all',inc)
git('apply','--whitespace=error-all',inc)
git('apply','--reverse','--check','--whitespace=error-all',inc)
frozen=json.loads((h/'freeze.json').read_text())['files']
modified=[name for name,digest in frozen.items() if not Path(name).is_file() or sha(name)!=digest]
assert all(sha(f)==value for f,value in live.items())
assert all(sha(f)==frozen[f] for f in names)
print(json.dumps(dict(base=base,checked=paths,live=len(live),shoe=len(names),frozen=len(frozen),overlap=sorted(set(live)&set(names)),differences=modified,unchangedIndex=not git('diff','--cached','--raw')),indent=2))
assert modified==['research/phase1/encounter/starts.mjs'],modified
