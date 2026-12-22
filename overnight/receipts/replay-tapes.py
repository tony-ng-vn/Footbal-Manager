"""Run a short diagnostic on a clean source export with the exact seven files."""
from pathlib import Path
import subprocess as sp, os, sys, tempfile, shutil, hashlib, json, time
p=Path(__file__).resolve().parent
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def run(script,output,job,*args):
 start=time.monotonic()
 assert script in ['one-setting','match-prefix','touch-branches','entry-test','early-angle','pose-compare']
 assert output in ('single.json','prefix.json','trial.json')
 src=p/(script+'.mjs'); target=p/(script+'-'+job+'.json')
 assert job.isalnum() and not target.exists()
 seal=json.loads((p/'joint-freeze.json').read_bytes())
 assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==seal['base']
 assert sp.check_output(['git','diff','--name-only','HEAD'])==b''
 patch=p.parent/'Joint.patch'
 assert sha(patch)==seal['patch']=='9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
 version=sp.check_output(['node','--version'],text=True).strip()
 assert version.startswith('v24.')
 with tempfile.TemporaryDirectory(prefix='joint-batch-') as tmp:
  td=Path(tmp)
  with sp.Popen(['git','archive',seal['base'],'--','src','tests','package.json','tools/play-match.ts'],stdout=sp.PIPE) as a:
   sp.run(['tar','-xf','-','-C',td],stdin=a.stdout,check=True)
  assert a.returncode==0
  assert script=='match-prefix' and args[0] in ('joint','original')
  if args[0]=='joint':sp.run(['git','apply','--whitespace=error-all',patch],cwd=tmp,check=True)
  for k,q in seal['after' if args[0]=='joint' else 'before'].items():assert sha(td/k)==q
  shutil.copyfile(src,td/src.name)
  proc=sp.run(['node','--single-threaded',src.name,*args],cwd=tmp,timeout=48,env={**os.environ,'PHASE_RECEIPT':str(p)})
  if proc.returncode:raise SystemExit(proc.returncode)
  data=json.loads((td/output).read_bytes())
  info=dict(script=sha(src),job=job,wrapper=sha(Path(__file__)),version=version,patch=sha(patch) if args[0]=='joint' else None,args=args,data=data,removed=sum(x.stat().st_size for x in td.rglob('*') if x.is_file()))
 assert not td.exists()
 with target.open('x') as fp:json.dump(info,fp,separators=(',',':'))
 print(target.name,round(time.monotonic()-start,3),info['removed'],'bytes removed')
if __name__=='__main__':run(*sys.argv[1:])
