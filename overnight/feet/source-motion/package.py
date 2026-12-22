"""Build only explicit review paths, using scratch patch targets and a disposable index."""
import hashlib,json,os,subprocess,tempfile
from pathlib import Path
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
out=Path(__file__).resolve().parent
parent=out.parent/'follow-through/feet.patch'
lab=Path('research/phase1/feet')
diag=lab/'source-motion'
body=Path('src/body/controller.ts')
prior=[lab/p for p in ('README.md','baseline.mjs','export.mjs','export.test.mjs','feet.mjs','feet.test.mjs','measure.mjs','rig.mjs','run.mjs','viewer.html')]+[body]
files=[diag/p for p in ('README.md','authored.mjs','blend.mjs','captures.mjs','fit.py','import.mjs','lab.mjs','metrics.mjs','published.mjs','return.mjs','sensitivity.mjs','spikes.mjs','tables.py')]
tests=[diag/p for p in ('audit.test.mjs','metrics.test.mjs','return.test.mjs')]
def git(*args,cwd=None,env=None,expected=0):
 p=subprocess.run(['git',*map(str,args)],cwd=cwd,stdout=subprocess.PIPE,env=env)
 assert p.returncode==expected,(p.returncode,args)
 return p.stdout
def sha(bytes):return hashlib.sha256(bytes).hexdigest()
def reviewed(names):
 patch=b''
 for name in names:
  text=name.read_bytes().decode('ascii')
  assert text.endswith('\n') and not name.is_symlink(),name
  patch+=git('diff','--no-ext-diff','--binary','--no-index','--','/dev/null',name,expected=1)
 return patch
assert git('rev-parse','HEAD').decode().strip()==base
assert sha(parent.read_bytes())=='3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5'
assert set(diag.iterdir())==set(files+tests)
assert set(map(Path,git('ls-files','-om','--exclude-standard','--',lab,body).decode().splitlines()))==set(prior+files+tests)
for line in (out/'freeze.sha256').read_text().splitlines():
 expected,name=line.split('  ')
 assert sha(Path(name).read_bytes())==expected,name
git('diff','--check',base,'--',lab,body)
layers={'diagnostics.patch':reviewed(files),'tests.patch':reviewed(tests)}
layers['source-motion.patch']=layers['diagnostics.patch']+layers['tests.patch']
layers['feet.patch']=parent.read_bytes()+layers['source-motion.patch']
with tempfile.TemporaryDirectory(dir=out,prefix='review-proof-') as temp:
 scratch=Path(temp)
 for filename,data in layers.items():
  assert b'/Users/' not in data and b'GIT binary patch' not in data
  dest=scratch/filename
  dest.write_bytes(data)
  git('apply','--reverse','--check','--whitespace=error-all',dest)
  print(filename,len(data),sha(data))
 index=dict(os.environ,GIT_INDEX_FILE=str(scratch/'temp.index'))
 git('read-tree',base,env=index)
 git('apply','--check','--cached','--whitespace=error-all',scratch/'feet.patch',env=index)
 print('Head and clean-index application verified',base)
 for num,sequence in enumerate([['feet.patch'],[parent,'source-motion.patch'],[parent,'diagnostics.patch','tests.patch']]):
  tree=scratch/('case'+str(num))
  (tree/body).parent.mkdir(parents=True)
  (tree/body).write_bytes(git('show',base+':'+str(body)))
  for p in sequence:
   file=scratch/p
   git('apply','--check','--whitespace=error-all',file,cwd=tree)
   git('apply','--whitespace=error-all',file,cwd=tree)
  actual={p.relative_to(tree) for p in tree.rglob('*') if p.is_file()}
  assert actual==set(prior+files+tests)
  for f in sorted(actual):assert (tree/f).read_bytes()==f.read_bytes(),f
  print('Exact reconstruction',num+1,len(actual),'files')
 for f in layers:
  if (out/f).exists(): assert (out/f).read_bytes()==layers[f],f
  else:(scratch/f).replace(out/f)
 checks=''.join(sha(data)+'  '+name+'\n' for name,data in layers.items())
 (out/'patches.sha256').write_text(checks)
print('Original dependency, sealed hashes, scope, whitespace, reverse and all reconstruction checks passed.')
