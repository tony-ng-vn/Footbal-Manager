"""Keep the new uncommitted prototype here and retain an exact reversible copy of its predecessor."""
from pathlib import Path
import subprocess,json,hashlib,shutil,sys
p=Path(__file__).parent;root=Path.cwd();old=p/'inherited'
def git(*args):return subprocess.check_output(['git',*args])
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
manifest=json.loads((p/'patches.json').read_text())[0]
assert git('rev-parse','HEAD').decode().strip()==manifest['base'] and not git('diff','--cached','--name-only')
assert git('branch','--show-current').strip()==b't3/phase-1-boot-and-ball-collisions'
assert str(root).endswith('/EXPERIMENT_CHECKOUT')
dest=old/'checkout';dest.mkdir(exist_ok=True)
historical=Path('tests/boot-contact.test.ts')
sources=[Path(f)for f in manifest['files'] if f.startswith('src/')]
tests=[Path(f)for f in manifest['files'] if f.startswith('tests/')]
assert set(git('diff','--name-only','HEAD').decode().splitlines())==set(map(str,sources))
assert all(sha(old/f.name)==sha(p/'versions/flat'/f.name)for f in sources)
assert sha(old/historical.name)==sha(p/'cases'/historical)
for f in sources+tests:
 new=p/'versions/unified'/f.name if f in sources else p/'cases'/f
 assert sha(new)==manifest['files'][str(f)]
if sys.argv[1]=='apply':
 git('apply','--check','--reverse',str(p.parent/'support'/'ball.patch'))
 for f in [*sources,historical]:
  assert not f.is_symlink() and sha(f)==sha(old/f.name)
 for f in tests:
  assert not f.exists() and not f.is_symlink()
 assert not (dest/historical.name).exists()
 historical.rename(dest/historical.name)
 for f in sources:shutil.copyfile(p/'versions/unified'/f.name,f)
 for f in tests:shutil.copyfile(p/'cases'/f,f)
else:assert sys.argv[1]=='verify'
git('diff','--check')
git('apply','--check','--reverse',str(p/'ball.patch'))
for file,expected in manifest['files'].items():assert sha(Path(file))==expected
assert sha(dest/historical.name)==sha(old/historical.name)
print('Original loose test intact at',dest/historical.name)
print('All four uncommitted paths and main patch agree. Prior pair byte-identical to archived flat candidate. Index clean.')
