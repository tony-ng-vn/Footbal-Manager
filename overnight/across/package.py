"""Rebuild only in a private temporary Git index and object directory, never a second checkout."""
from pathlib import Path
import tempfile,hashlib,os,subprocess,sys,json
A=Path(os.environ['A']);T=A.parent/'timing'
manifest=json.loads((A/'freeze.json').read_text())
base=manifest['base']
verify='--verify' in sys.argv
def git(*args,env=None,stdin=None):
 return subprocess.check_output(['git',*args],env=env,input=stdin)
def sha(data):return hashlib.sha256(data).hexdigest()
def real(*args):return git(*args).decode().strip()
assert real('rev-parse','HEAD')==base and not real('diff','--cached','--name-only')
index=Path(real('rev-parse','--git-path','index')).resolve()
start=sha(index.read_bytes())
obj=Path(real('rev-parse','--git-path','objects')).resolve()
assert obj.is_dir()
timing=(T/'timing.patch').read_bytes()
assert sha(timing)==manifest['evidence']['../timing/timing.patch']
for k,v in manifest['files'].items():assert sha(Path(k).read_bytes())==v,k
prefix='research/phase1/across/'
additions=sorted(k for k in manifest['files'] if k.startswith(prefix))
assert len(additions)==9
assert sorted(str(p) for p in Path(prefix).rglob('*') if p.is_file())==additions
with tempfile.TemporaryDirectory(prefix='index-',dir=A) as d:
 tmp=Path(d);private=tmp/'objects';private.mkdir()
 env=dict(os.environ,GIT_INDEX_FILE=str(tmp/'index'),GIT_OBJECT_DIRECTORY=str(private),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(obj))
 def local(*args,stdin=None):return git(*args,env=env,stdin=stdin)
 def tree():return local('write-tree').decode().strip()
 def apply(p,undo=False):
  a=['apply','--cached','--whitespace=error']
  if undo:a.append('--reverse')
  local(*a,'--check','-',stdin=p)
  local(*a,'-',stdin=p)
 def patch(parent):return local('diff','--cached','--binary','--full-index','--no-ext-diff','--no-textconv','--no-renames','--src-prefix=a/','--dst-prefix=b/',parent,'--')
 def changes(parent):return local('diff','--cached','--name-only',parent,'--').decode().splitlines()
 local('read-tree',base)
 source=tree()
 apply(timing)
 previous=tree()
 print('HEAD',base,'base tree',source)
 print('timing.patch',sha(timing),'timing tree',previous)
 assert previous==manifest['archivedTree'],(previous,manifest['archivedTree'])
 before=changes(base)
 assert all(k=='src/body/controller.ts' or k.startswith(('research/phase1/feet/','research/phase1/timing/')) for k in before)
 local('add','--force','--',*additions)
 tip=tree()
 assert changes(previous)==additions
 both=changes(base)
 assert set(both)==set(before+additions)
 local('diff','--cached','--check',base)
 payload={'across.patch':patch(base),'across-increment.patch':patch(previous)}
 for name,data in payload.items():
  assert b'/Users/' not in data and b'Football-phase1' not in data and b'/.entire/' not in data
  git('apply','--reverse','--check','--whitespace=error','-',stdin=data)
  print(name,len(data),'bytes',sha(data),'reverse check on working files passed')
 for files in [['across.patch'],['timing.patch','across-increment.patch']]:
  local('read-tree',base)
  route=[timing if f=='timing.patch' else payload[f] for f in files]
  for p in route:apply(p)
  assert tree()==tip
  local('diff','--cached','--check',base)
  for k in both:assert local('show',':'+k)==Path(k).read_bytes(),k
  print(' + '.join(files),'=>',tip,len(both),'identical changed files')
  for p in route[::-1]:apply(p,True)
  assert tree()==source
  print('Reversed to the exact base tree')
 record={'base':base,'baseTree':source,'timingTree':previous,'resultTree':tip,'allFiles':both,'incrementFiles':additions,'sha256':{k:sha(v) for k,v in payload.items()}}
 payload['patches.json']=(json.dumps(record,indent=2)+'\n').encode()
 for name,data in payload.items():
  if verify:assert (A/name).read_bytes()==data
  else:
   with (A/name).open('xb') as f:f.write(data)
assert sha(index.read_bytes())==start and not real('diff','--cached','--name-only')
print('No real index, branch, commit or original checkout change. Increment contains only',len(additions),'across files.')
