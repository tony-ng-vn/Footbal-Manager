from pathlib import Path
import hashlib,os,subprocess,tempfile
S=Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(prefix='repeat-',dir=S) as temp:
 target=Path(temp)/'fresh'
 subprocess.run(['node','--single-threaded','--import',os.environ['E']+'/local.mjs',
                 'research/phase1/shoe/run.mjs','fresh','boxed',str(target)],check=True)
 for suffix in ('.json.gz','.json'):
  rerun=Path(str(target)+suffix).read_bytes()
  prior=(S/'final'/('fresh'+suffix)).read_bytes()
  if rerun!=prior:
   (S/('repeat-mismatch'+suffix)).write_bytes(rerun)
   raise AssertionError(suffix)
  print('Identical fresh'+suffix,len(prior),hashlib.sha256(prior).hexdigest())
