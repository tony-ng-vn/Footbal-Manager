"""Verify named patches independently in disposable folders containing only touched originals."""
from pathlib import Path,PurePosixPath
import json,subprocess,os,tempfile,hashlib,sys,re
root=Path(__file__).resolve().parents[1]
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def git(*cmd,cwd=None):
 return subprocess.check_output(['git',*map(str,cmd)],cwd=cwd)
def sha(a):return hashlib.sha256(a).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==base
assert not git('diff','--name-only','HEAD')
def do(name):
 path=root/name;assert path.suffix=='.patch' and path.is_file() and path.resolve().is_relative_to(root)
 patch=path.read_bytes()
 result=dict(path=name,base=base,sha256=sha(patch))
 assert not any(x.encode() in patch for x in ('new file mode 120000','-----BEGIN PRIVATE KEY','.entire/','GIT binary patch'))
 paths=[p.split('\t')[-1] for p in git('apply','--numstat',path).decode().splitlines()]
 assert len(paths)>0 and len(paths)==len(set(paths))
 assert all(not PurePosixPath(f).is_absolute() and '..' not in PurePosixPath(f).parts and not set(PurePosixPath(f).parts).intersection({'.git','node_modules','.entire'}) for f in paths)
 original=set(git('ls-tree','-r','--name-only',base,'--',*paths).decode().splitlines())
 assert original<=set(paths)
 git('apply','--check','--whitespace=error-all',path)
 with tempfile.TemporaryDirectory(dir=root/'receipts',prefix='verify-source-') as tmp:
  wd=Path(tmp)
  for f in sorted(original):
   q=wd/f;q.parent.mkdir(parents=True,exist_ok=True)
   q.write_bytes(git('show',base+':'+f))
   if os.access(f,os.X_OK):q.chmod(0o755)
  def tree():
   return {f:sha((wd/f).read_bytes()) for f in paths if (wd/f).exists()}
  before=tree()
  git('apply','--whitespace=error-all',path,cwd=wd)
  after=tree()
  assert git('apply','--reverse','--check',path,cwd=wd)==b''
  git('apply','--reverse',path,cwd=wd)
  assert before==tree()
  result.update(applies=True,reverse=True,files=paths,after=after,original=before,absoluteLocalPaths=any(x in patch for x in (b'/Users/',b'/private/tmp/')))
 return result
name=sys.argv[1]
assert re.fullmatch('[a-z0-9-]+',name)
out=root/'receipts'/(name+'-verified.json')
assert not out.exists()
rows=[do(n) for n in sys.argv[2:]]
assert rows
with out.open('x') as fp:json.dump(rows,fp,indent=1)
for r in rows: print(r['path'],r['sha256'][:9],len(r['files']),'files, local path',r['absoluteLocalPaths'])
