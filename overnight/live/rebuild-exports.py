"""Rebuild the predecessor CLI examples only in a private temporary directory."""
from pathlib import Path
import hashlib, json, os, subprocess, tempfile, shutil
out=Path(__file__).resolve().parent
archive=Path(os.environ["E"])
src=Path('research/phase1/encounter')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
checks={}
with tempfile.TemporaryDirectory(dir=out,prefix='cli-rebuild-') as scratch:
 d=Path(scratch)
 (d/'replay').mkdir()
 (d/'frozen').mkdir()
 for k in ['broad','validation','open','return']:
  name=k+'.jsonl.gz'
  shutil.copyfile(archive/'frozen'/name,d/'frozen'/name)
 env=dict(os.environ,E=str(d),R=str(src))
 examples=archive/'examples.mjs'
 for args in [[src/'export.mjs',d/'replay'],[examples],[examples,'--residual']]:
  subprocess.run(['node','--single-threaded',*args],env=env,stdout=subprocess.DEVNULL,check=True)
 for p in sorted((d/'replay').iterdir()):
  original=archive/'replay'/p.name
  checks[p.name]=dict(bytes=p.stat().st_size,sha256=sha(p),same=p.read_bytes()==original.read_bytes())
 assert len(checks)==10
print(json.dumps(checks,indent=2))
assert all(r['same'] for r in checks.values())
