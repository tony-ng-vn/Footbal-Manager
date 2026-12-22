"""Freeze the seven-file runtime and test patch separately from all labs."""
from pathlib import Path
import hashlib,subprocess,json,sys,tempfile,re
r=Path(__file__).resolve().parent
p=r.parent
def h(x):return hashlib.sha256(x).hexdigest()
def sh(*args,wd=None):return subprocess.check_output(args,cwd=wd)
spec=r/'full-joint.json'
assert h(spec.read_bytes())=='598770378ebaa22fd39c215e9191facd3ae9bc2c350139e7dcc72687f99f6c18'
src=json.loads(spec.read_bytes())
base=src['base']
assert sh('git','rev-parse','HEAD').decode().strip()==base
assert not sh('git','diff','--name-only','HEAD')
frozen=p/'Joint.patch'
memo=r/'joint-freeze.json'
blocks=[]
paths=[]
for c in src['changes']:
 path=p/c['path']
 data=path.read_bytes()
 assert h(data)==c['sha256'] and data.startswith(b'diff --git a/')
 for b in re.split(rb'(?=^diff --git a/)',data,flags=re.M):
  if not b:continue
  old,new=b.splitlines()[0].decode().split(' ')[-2:]
  assert old[2:]==new[2:] and old.startswith('a/') and new.startswith('b/')
  name=old[2:]
  if name.startswith('research/'):continue
  assert name.startswith(('src/','tests/')) and name.endswith('.ts') and name not in paths
  assert b'GIT binary patch' not in b and b'file mode' not in b
  paths.append(name);blocks.append(b)
assert len(paths)==7 and sum(n.startswith('src/') for n in paths)==4
assert set(paths)=={'src/physics/motion.ts','src/small-match/turf.ts','src/eleven/decisions.ts','src/small-match/perception/sight.ts','tests/eleven-shape.test.ts','tests/full-player.test.ts','tests/turf.test.ts'}
buf=b''.join(blocks)
def check(wd,f):
 sh('git','apply','--check','--whitespace=error-all',f,wd=wd)
 sh('git','apply','--whitespace=error-all',f,wd=wd)
def dig(wd):
 return {name:h((wd/name).read_bytes()) for name in paths}
with tempfile.TemporaryDirectory(prefix='joint-compare-') as td:
 wd=Path(td)
 for name in paths:
  t=wd/name
  t.parent.mkdir(exist_ok=True,parents=True)
  t.write_bytes(sh('git','show',base+':'+name))
 pre=dig(wd)
 for c in src['changes']:check(wd,p/c['path'])
 expected=dig(wd)
 for c in reversed(src['changes']):sh('git','apply','--reverse',p/c['path'],wd=wd)
 assert dig(wd)==pre
 (wd/'compare.patch').write_bytes(buf)
 check(wd,'compare.patch')
 assert dig(wd)==expected
 sh('git','apply','--reverse','compare.patch',wd=wd)
 assert dig(wd)==pre
 size=sum(x.stat().st_size for x in wd.rglob('*') if x.is_file())
assert not wd.exists()
rec=dict(base=base,source=h(spec.read_bytes()),patch=h(buf),bytes=len(buf),before=pre,after=expected,proof=h(Path(__file__).read_bytes()),removed=size)
if '--save' in sys.argv:
 assert not frozen.exists() and not memo.exists()
 with frozen.open('xb') as f:f.write(buf)
 with memo.open('x') as f:json.dump(rec,f,indent=1)
else:
 assert buf==frozen.read_bytes() and json.loads(memo.read_bytes())==rec
print(rec['patch'],len(paths),len(buf),'bytes')
