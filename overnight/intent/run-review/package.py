import hashlib, json,os,subprocess
from pathlib import Path
d=Path(__file__).parent
src=Path('research/phase1/intent/run-review')
stage=Path('artifacts/run-review/check')
stage.mkdir()
files=sorted(p for p in src.rglob('*') if p.is_file())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def git(*args,data=None,env=None):
 return subprocess.run(['git',*map(str,args)],input=data,capture_output=True,check=True,env=env).stdout
assert git('rev-parse','HEAD').decode().strip()==base
changes=[]
for path in files:
 assert path.suffix in ('.md','.txt','.mjs','.diff')
 p=subprocess.run(['git','diff','--no-index','--no-ext-diff','--binary','--','/dev/null',str(path)],capture_output=True)
 assert p.returncode==1 and not p.stderr and p.stdout.startswith(b'diff --git a/research/phase1/intent/run-review/')
 changes.append(p.stdout)
patch=b''.join(changes)
assert patch.isascii()
for x in [b'/Users/',b'/tmp/',b'.t3/',b'wEO9Cj',b'.entire']:assert x not in patch
objects=stage/'objects'
objects.mkdir()
alt=Path(git('rev-parse','--git-path','objects').decode().strip()).resolve()
env={**os.environ,'GIT_INDEX_FILE':str((stage/'index').resolve()),'GIT_OBJECT_DIRECTORY':str(objects.resolve()),'GIT_ALTERNATE_OBJECT_DIRECTORIES':str(alt)}
try:
 git('read-tree',base,env=env)
 git('apply','--cached','--check','--whitespace=error-all','-',data=patch,env=env)
 git('apply','--cached','--whitespace=error-all','-',data=patch,env=env)
 assert git('diff','--cached','--name-only',base,env=env).decode().splitlines()==list(map(str,files))
 git('diff','--check','--cached',base,env=env)
 git('apply','--reverse','--check','--cached','-',data=patch,env=env)
 git('apply','--reverse','--cached','-',data=patch,env=env)
 assert git('write-tree',env=env)==git('rev-parse',base+'^{tree}')
 restore=stage/'restore'
 git('apply','--directory='+str(restore),'--whitespace=error-all','-',data=patch)
 for f in files: assert f.read_bytes()==(restore/f).read_bytes()
except subprocess.CalledProcessError as e:
 print(e.cmd,e.stderr.decode()[:900])
 raise
out=d/'run-review.patch'
with out.open('xb') as stream: stream.write(patch)
summary={'base':base,'files':list(map(str,files)),'bytes':len(patch),'sha256':hashlib.sha256(patch).hexdigest(),
 'onlyStudyFiles':True,'ascii':True,'whitespaceCheck':True,'cleanIndex':True,'reverseToBase':True,'restoredByteForByte':True}
with (d/'application.json').open('x') as stream:json.dump(summary,stream,indent=2)
print(len(files),len(patch),summary['sha256'])
