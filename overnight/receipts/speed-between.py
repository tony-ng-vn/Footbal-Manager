from pathlib import Path
import sys, hashlib, json, subprocess as sp, tempfile, os, shutil
p=Path(__file__).resolve().parent
def H(x):return hashlib.sha256(x.read_bytes()).hexdigest()
m=json.loads((p/'joint-freeze.json').read_bytes())
assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==m['base']
assert sp.check_output(['git','diff','--name-only','HEAD'])==b''
f=p/'speed-between.json'
if '--save' in sys.argv:assert not f.exists()
rows=[]
for name in ['joint','endpoint']:
 with tempfile.TemporaryDirectory(prefix='contact-bridge-') as wd:
  d=Path(wd)
  with sp.Popen(['git','archive',m['base'],'--','src','tests','package.json'],stdout=sp.PIPE) as a:
   sp.run(['tar','-xf','-','-C',wd],stdin=a.stdout,check=True)
  assert a.returncode==0
  patch=p.parent/('Joint.patch' if name=='joint' else 'roll/roll.patch')
  expected=m['patch'] if name=='joint' else json.loads((p/'full-endpoint.json').read_bytes())['changes'][0]['sha256']
  assert H(patch)==expected
  sp.run(['git','apply','--whitespace=error-all',patch],cwd=wd,check=True,env={**os.environ,'GIT_CEILING_DIRECTORIES':str(d.parent)})
  for file,h in m['after'].items():assert H(d/file)==(h if name=='joint' or file in ['src/small-match/perception/sight.ts','tests/full-player.test.ts'] else m['before'][file])
  shutil.copy(p/'speed-between.mjs',d/'check.mjs')
  for s in ([2201,2203] if name=='joint' else [2203,2204]):
   file=p/f'speed-{name}-{s}.json'
   q=json.loads(sp.check_output(['node','--single-threaded','check.mjs',str(file),name],cwd=wd))
   assert q['seed']==s and q['source']==H(file)
   for g in q['list']:print(name,s,g)
   rows.append(q)
 assert not d.exists()
out=dict(driver=H(Path(__file__)),observer=H(p/'speed-between.mjs'),results=rows)
if '--save' in sys.argv:
 with f.open('x') as fd:json.dump(out,fd,indent=1)
else:assert out==json.loads(f.read_bytes())
