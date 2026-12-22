"""Create and prove both patch routes with an isolated temporary Git index and object store."""
import hashlib,os,subprocess,tempfile,sys
from pathlib import Path
out=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
frozen=out.parent/'feet/follow-through/feet.patch'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(frozen.read_bytes())=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
feet=Path('research/phase1/feet')
timing=Path('research/phase1/timing')
files=['src/body/controller.ts']+[str(feet/n) for n in ['README.md','baseline.mjs','export.mjs','export.test.mjs','feet.mjs','feet.test.mjs','measure.mjs','rig.mjs','run.mjs','viewer.html']]
additions=[str(timing/n) for n in ['README.md','export.mjs','gate.mjs','policy.mjs','score.mjs','starts.mjs','study.mjs','timing.test.mjs','trial.mjs']]
allfiles=files+additions
subset=[str(feet/'feet.mjs')]+additions
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
 return subprocess.run(['git','-c','core.fsmonitor=false','-c','index.threads=1','-c','pack.threads=1',*args],env=env,input=data,stdout=subprocess.PIPE,check=True).stdout
def text(*args):return git(*args).decode().strip()
assert text('rev-parse','HEAD')==base
assert not git('diff','--cached','--name-only','--',*allfiles)
orig=text('rev-parse','--git-path','objects')
def apply(p):
 args=['--cached','--whitespace=error-all',str(p)]
 git('apply','--check',*args)
 git('apply',*args)
 return text('write-tree')
def check(candidate,files):
 assert not git('diff','--cached','--check',candidate)
 got=set(text('diff','--cached','--name-only',candidate).splitlines())
 assert got==set(files),got^set(files)
 for name in files:
  assert git('show',':'+name)==Path(name).read_bytes(),name
def dump(name,tree):
 diff=git('diff','--cached','--no-ext-diff','--no-textconv','--full-index','--binary',tree)
 assert b'/Users/' not in diff and b'GIT binary patch' not in diff and b'.entire/' not in diff
 assert diff.decode('ascii').endswith('\n')
 if '--verify' in sys.argv:assert (out/name).read_bytes()==diff
 else:
  p=folder/name
  p.write_bytes(diff)
  p.replace(out/name)
 print(name,len(diff),'bytes SHA256',sha(diff))
with tempfile.TemporaryDirectory(prefix='patch-proof-',dir=out) as temp:
 folder=Path(temp)
 (folder/'objects').mkdir()
 env.update(GIT_INDEX_FILE=str(folder/'index'),GIT_OBJECT_DIRECTORY=str(folder/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(Path(orig).resolve()))
 git('read-tree',base)
 prior=apply(frozen)
 assert set(text('diff','--cached','--name-only',base).splitlines())==set(files)
 for name in files:
  if name not in subset: assert git('show',':'+name)==Path(name).read_bytes(),name
  else: assert sha(git('show',':'+name))=='ecffd053bf4d312d31806f73ad130d759e56a32528dda62c61744fb348b0f7c8'
 print('Reviewed base',base,'original prerequisite tree',prior)
 lines=[]
 for name in subset:
  obj=git('hash-object','-w','--stdin',data=Path(name).read_bytes()).decode().strip()
  lines.append('100644 '+obj+'\t'+name+'\n')
 git('update-index','--index-info',data=''.join(lines).encode())
 tree=text('write-tree')
 check(base,allfiles);check(prior,subset)
 dump('timing.patch',base)
 dump('timing-increment.patch',prior)
 for name in ['timing.patch','timing-increment.patch']:
  git('apply','--reverse','--check',str(out/name))
  git('read-tree',base)
  if 'increment' in name: assert apply(frozen)==prior
  assert apply(out/name)==tree
  check(base,allfiles)
  print(name,'reverse check, clean forward check and reconstructed bytes match all',len(allfiles),'files at tree',tree)
 print(git('diff','--cached','--stat',prior).decode())
