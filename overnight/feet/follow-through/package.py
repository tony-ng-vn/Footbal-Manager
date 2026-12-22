"""Collect exactly the tested sources, preserving the checkout and Git's real index."""
from pathlib import Path
import hashlib,os,subprocess,tempfile
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
out=Path(__file__).resolve().parent
lab=Path('research/phase1/feet')
body='src/body/controller.ts'
files=[str(lab/name) for name in (
 'README.md','baseline.mjs','export.mjs','export.test.mjs','feet.mjs','feet.test.mjs',
 'measure.mjs','rig.mjs','run.mjs','viewer.html')]
def git(*args,env=None,expected=0,cwd=None):
 p=subprocess.run(['git',*args],env=env,cwd=cwd,stdout=subprocess.PIPE)
 assert p.returncode==expected,(p.returncode,args)
 return p.stdout
assert git('rev-parse','HEAD').decode().strip()==base
assert set(git('ls-files','-om','--exclude-standard','--',str(lab),body).decode().splitlines())==set(files+[body])
git('diff','--check',base,'--',body)
patch=git('diff','--no-ext-diff','--full-index','--binary',base,'--',body)
for name in files:
 raw=Path(name).read_bytes()
 assert raw.decode('ascii').endswith('\n')
 patch+=git('diff','--no-ext-diff','--binary','--no-index','--','/dev/null',name,expected=1)
assert b'/Users/' not in patch and b'GIT binary patch' not in patch
with tempfile.TemporaryDirectory(dir=out,prefix='patch-proof-') as p:
 folder=Path(p)
 candidate=folder/'feet.patch'
 candidate.write_bytes(patch)
 git('apply','--reverse','--check',str(candidate))
 private=dict(os.environ,GIT_INDEX_FILE=str(folder/'scratch.index'))
 git('read-tree',base,env=private)
 git('apply','--check','--cached','--whitespace=error-all',str(candidate),env=private)
 before=folder/body
 before.parent.mkdir(parents=True)
 before.write_bytes(git('show',base+':'+body))
 git('apply','--whitespace=error-all',str(candidate),cwd=folder)
 for name in files+[body]:
  assert (folder/name).read_bytes()==Path(name).read_bytes(),name
 print(git('apply','--numstat',str(candidate)).decode(),end='')
 print('Base',base)
 print('Reverse check, clean index forward check and identical reconstructed bytes for',len(files)+1,'files.')
 print('Patch',len(patch),'bytes SHA-256',hashlib.sha256(patch).hexdigest())
 candidate.replace(out/'feet.patch')
