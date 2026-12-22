"""One small batch of paired tiny-input tests on a verified source export."""
from pathlib import Path
import subprocess as sp,hashlib,json,sys,tempfile,shutil,os,time
here=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def call(*args,at=None):return sp.check_output(args,cwd=at)
def payload(a):return {k:v for k,v in a.items() if k not in ('program','set')}
def main():
 name,mode,part=sys.argv[1:]
 assert name in ['reference','line','pair','joint','endpoint']
 assert mode in ['base','swap','flip'] and part in ['proof','a','b','c','d']
 if part=='proof':assert mode=='swap' and name in ['reference','line','pair','joint']
 if part in ['c','d']:assert name in ['reference','joint']
 seed0=(9897000 if part in ['c','d'] else 9877000)+(6 if part in ['b','d'] else 0)
 seeds=[9877005] if part=='proof' else list(range(seed0,seed0+6))
 spec=here/f'full-{name}.json'; manifest=json.loads(spec.read_bytes())
 assert call('git','rev-parse','HEAD').decode().strip()==manifest['base']=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
 assert not call('git','diff','--name-only','HEAD')
 assert call('node','-v').decode().startswith('v24.')
 code=here/'line-sample.mjs'
 assert sha(code)=='4feb2b5797609dbd047fc3997335ed6a3cc6b73149e4073d1e23bc4a38f1da1e'
 body=code.read_text()
 a=body.index("assert.equal(set,'line')");b=body.index('const modulePath=')
 body=body[:a]+f"assert.equal(set,'{name}')\n"+body[b:]
 body=body.replace('seed<=9877011','seed<=9877011||seed>=9897000&&seed<=9897011').replace('seed===9877000','seed===9877000||seed===9897000')
 target=here/'paired'/f'{name}-{mode}-{part}.json'
 target.parent.mkdir(exist_ok=True)
 assert not target.exists()
 now=time.monotonic()
 with tempfile.TemporaryDirectory(prefix='check-physical-') as td:
  td=Path(td)
  with sp.Popen(['git','archive',manifest['base'],'--','src','package.json'],stdout=sp.PIPE) as arc:
   sp.run(['tar','-xf','-','-C',td],stdin=arc.stdout,check=True)
  assert arc.returncode==0 and not (td/'.git').exists()
  for change in manifest['changes']:
   path=here.parent/change['path']
   assert sha(path)==change['sha256'] and here.parent in path.resolve().parents
   call('git','apply','--include=src/**','--check','--whitespace=error-all',path,at=td)
   call('git','apply','--include=src/**','--whitespace=error-all',path,at=td)
  for path,digest in [('line/decision.patch','21a0d8be39919d7a858f3195fb6b52a7e27b178a694a3ae919dccfc98b94d4c3'),('roll/roll.patch','7bc52a4023d4ab9bf53d7b3f8b184f164e1b84a57d67e4bd067e1a38bba2a89e')]:
   if any(x['path']==path for x in manifest['changes']):
    f='src/eleven/decisions.ts' if path.startswith('line') else 'src/small-match/perception/sight.ts'
    assert sha(td/f)==digest
  m=td/'micro.mjs';m.write_text(body)
  fingerprint=hashlib.sha256()
  for f in sorted((td/'src').rglob('*')):
   if f.is_file():fingerprint.update((str(f.relative_to(td))+' '+sha(f)+'\n').encode())
  call('node','--single-threaded',m,name,mode,*map(str,seeds),at=td)
  rows=[]
  for seed in seeds:
   obj=json.loads((td/f'sensitivity-{name}-{mode}-{seed}.json').read_bytes())
   assert obj['program']==sha(m)
   rows.append(obj)
   if seed<9897000 and name in ('reference','line'):
    orig=here/f"sensitivity-{'line' if name=='line' else 'ref'}-{mode}-{seed}.json"
    assert payload(obj)==payload(json.loads(orig.read_bytes())),orig
  size=sum(x.stat().st_size for x in td.rglob('*') if x.is_file())
 assert not td.exists()
 data=dict(source=fingerprint.hexdigest(),manifest=sha(spec),code=sha(code),script=sha(Path(__file__)),test=sha(m) if m.exists() else rows[0]['program'],rows=rows,removed=size)
 with target.open('x') as f:json.dump(data,f,separators=(',',':'))
 print(target.name,len(rows),'cases, complete',sum(1 for r in rows if r['complete']), 'seconds',round(time.monotonic()-now,2),'bytes removed',size)
if __name__=='__main__':main()
