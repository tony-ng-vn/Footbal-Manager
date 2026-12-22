"""Create disjoint complete and incremental patches, then test exact restoration in disposable ignored files."""
from pathlib import Path
import subprocess,json,hashlib,tempfile
O=Path(__file__).resolve().parents[1]
root=Path('artifacts/phase1/compression/caller')
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
p='src/small-match/rules/compression.ts'
c='src/small-match/rules/contact.ts'
t='tests/compression.test.ts'
u='tests/support-reentry.test.ts'
def sha(b):return hashlib.sha256(b).hexdigest()
def git(*args):return subprocess.check_output(['git',*map(str,args)])
def old(path):return git('show',base+':'+path)
def diff(path):
 res=subprocess.run(['git','diff','--binary','--no-index',path if path==c else '/dev/null',str(root/path)],stdout=subprocess.PIPE)
 assert res.returncode==1
 assert bytes(str(root),'utf8') not in (root/path).read_bytes()
 return res.stdout.replace(bytes(str(root)+'/','utf8'),b'')
assert git('rev-parse','HEAD').decode().strip()==base
assert git('diff','--name-only',base,'--','src').decode().splitlines()==[p]
assert (root/c).read_bytes()!=old(c)
git('diff','--cached','--quiet')
git('diff','--check')
solver=(O/'compression-only.patch').read_bytes()
assert sha(solver)=='e6858459909888bc95b58fde99b18157a691ee59f85600ea40f34224a9290afb'
caller=diff(c)+diff(u)
for path in [c,u]:
 (O/'caller'/Path(path).name).write_bytes((root/path).read_bytes())
for name,data in [('caller-only',caller),('caller-after-compression',caller),('compression',solver+caller)]:
 path=O/(name+'.patch')
 if path.exists(): assert path.read_bytes()==data
 else: path.write_bytes(data)
expected={p:Path(p).read_bytes(),c:(root/c).read_bytes(),u:(root/u).read_bytes(),t:Path(t).read_bytes()}
unchanged={p:old(p),c:old(c)}
checks={}
for key,file,chosen in [('reference',None,[]),('solver','compression-only.patch',[p,t]),('caller','caller-only.patch',[c,u]),('both','compression.patch',[p,t,c,u])]:
 data=(O/file).read_bytes() if file else b''
 if file:
  git('apply','--cached','--check','--whitespace=error-all',O/file)
  print(git('apply','--stat',O/file).decode().rstrip())
 restore={**unchanged,**{k:expected[k] for k in chosen}}
 def replay(chain):
  with tempfile.TemporaryDirectory(dir=root,prefix='verify-') as tmp:
   work=Path(tmp).resolve().relative_to(Path.cwd())
   for path,b in unchanged.items():
    dst=work/path
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_bytes(b)
   for patch in chain:git('apply','--no-index','--whitespace=error-all','--directory='+str(work),O/patch)
   actual={str(q.relative_to(work)):q.read_bytes() for q in work.rglob('*') if q.is_file()}
   assert actual==restore,actual.keys()
   for patch in reversed(chain):git('apply','--no-index','-R','--directory='+str(work),O/patch)
   assert {str(q.relative_to(work)):q.read_bytes() for q in work.rglob('*') if q.is_file()}==unchanged
 replay([file] if file else [])
 if key=='both':
  replay(['compression-only.patch','caller-after-compression.patch'])
  replay(['caller-only.patch','compression-only.patch'])
 checks[key]={'file':file,'bytes':len(data),'sha256':sha(data),'files':{path:sha(b)for path,b in sorted(restore.items())},
    'exactApplyAndReverse':True,'contentSetSHA256':sha(b''.join(p.encode()+b'\0'+v+b'\0' for p,v in sorted(restore.items())))}
 print(key,sha(data),checks[key]['contentSetSHA256'])
checks['incremental']={'from':'solver','to':'both','file':'caller-after-compression.patch','sha256':sha(caller),
  'exactApplyAndReverse':True,'sameBytesAs':'caller-only.patch'}
(O/'PATCHES.json').write_text(json.dumps({'base':base,'referenceNotes':'No patch. SHA-256 of the empty diff. Each content set hashes sorted path, NUL, file bytes, NUL for the affected runtime and test files present in that arm.','arms':checks},indent=2)+'\n')
print('Cached check, source bytes, disjoint application in both orders, reverse and whitespace OK. Reference has no changes.')
