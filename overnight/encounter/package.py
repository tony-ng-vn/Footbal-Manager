"""Build both local patch routes with a private index and object database only."""
import hashlib, os, subprocess, sys, tempfile, json
from pathlib import Path
out=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
prereq=out.parent/'timing/timing.patch'
sha=lambda data: hashlib.sha256(data).hexdigest()
assert sha(prereq.read_bytes())=='6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547'
root=Path('research/phase1')
priorFiles=['src/body/controller.ts']+[str(f) for d in ['feet','timing'] for f in sorted((root/d).iterdir())]
lab=[str(f) for f in sorted((root/'encounter').iterdir())]
assert len(priorFiles)==20 and all(p.endswith(('.mjs','.md')) for p in lab)
delta=['research/phase1/feet/'+p+'.mjs' for p in ('feet','measure','rig')]+['research/phase1/timing/trial.mjs']+lab
full=priorFiles+lab
before=json.loads((out.parent/'timing/freeze.json').read_text())['files']
pin=json.loads((out/'freeze.json').read_text())['files']
for p in full:assert sha(Path(p).read_bytes())==pin[p],p
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args, data=None):
 return subprocess.run(['git','-c','core.fsmonitor=false','-c','index.threads=1','-c','pack.threads=1','-c','core.autocrlf=false',*args],
   input=data,env=env,stdout=subprocess.PIPE,check=True).stdout
text=lambda *args:git(*args).decode().strip()
assert text('rev-parse','HEAD')==base and not text('diff','--cached','--name-only')
objects=Path(text('rev-parse','--git-path','objects')).resolve()
def apply(path):
 args=['--cached','--whitespace=error-all',str(path)]
 git('apply','--check',*args)
 git('apply',*args)
 return text('write-tree')
def match(tree,names):
 assert not git('diff','--cached','--check',tree)
 actual=set(text('diff','--cached','--name-only',tree).splitlines())
 assert actual==set(names),actual^set(names)
def bytesMatch(names,prior=False):
 # Single cat-file batch avoids starting a process per source.
 keys=[':'+p for p in names]
 payload=git('cat-file','--batch',data=('\n'.join(keys)+'\n').encode())
 for p in names:
  head,payload=payload.split(b'\n',1)
  n=int(head.split()[-1]); blob=payload[:n]; payload=payload[n+1:]
  if prior and p in delta: assert sha(blob)==before[p],p
  else:assert blob==Path(p).read_bytes(),p
 assert not payload
def save(tree,name):
 data=git('diff','--cached','--binary','--no-ext-diff','--no-textconv','--full-index',tree)
 assert data.decode('ascii').endswith('\n')
 for needle in [b'/Users/',b'.entire/',b'GIT binary patch',b'node_modules/',b'Football-phase1.']:
  assert needle not in data,needle
 if '--verify' in sys.argv:assert data==(out/name).read_bytes()
 else:
  patch=scratch/name
  patch.write_bytes(data)
  patch.replace(out/name)
 print(name,len(data),'bytes SHA256',sha(data))
with tempfile.TemporaryDirectory(prefix='private-proof-',dir=out) as folder:
 scratch=Path(folder)
 (scratch/'objects').mkdir()
 env.update(GIT_INDEX_FILE=str(scratch/'index'),GIT_OBJECT_DIRECTORY=str(scratch/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
 git('read-tree',base)
 prior=apply(prereq)
 print('Base',base,'timing tree',prior)
 match(base,priorFiles)
 bytesMatch(priorFiles,True)
 records=[]
 for path in delta:
  obj=git('hash-object','-w','--stdin',data=Path(path).read_bytes()).decode().strip()
  records.append('100644 '+obj+'\t'+path+'\n')
 git('update-index','--index-info',data=''.join(records).encode())
 finished=text('write-tree')
 match(base,full)
 match(prior,delta)
 bytesMatch(full)
 print('Final tree',finished,'total',len(full),'increment',len(delta),'encounter',len(lab))
 for tree,name in [(base,'encounter.patch'),(prior,'encounter-increment.patch')]:
  save(tree,name)
  git('apply','--reverse','--check','--whitespace=error-all',str(out/name))
  git('read-tree',tree)
  assert apply(out/name)==finished
  match(base,full)
  bytesMatch(full)
  print('Verified reverse, forward, tree, whitespace, all bytes',name)
 print(git('diff','--cached','--stat',prior).decode())
