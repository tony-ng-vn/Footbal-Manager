"""Prove both patch routes in temporary indexes. Never stage the user's files."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile
out=Path(__file__).resolve().parent
root=Path('research/phase1')
sha=lambda b:hashlib.sha256(b).hexdigest()
seal=json.loads((out/'freeze.json').read_text())
base=seal['base']
before='6cef705e027b27eab79203602bf224c6e27845b3'
pre=out.parent/'encounter/encounter.patch'
assert sha(pre.read_bytes())==seal['evidence']['../encounter/encounter.patch']
lab=sorted(str(p) for p in (root/'shoe').iterdir())
assert all(p.endswith(('.mjs','.md')) for p in lab)
assert lab==sorted(p for p in seal['files'] if p.startswith('research/phase1/shoe/'))
for name,want in seal['files'].items():
 assert sha(Path(name).read_bytes())==want,name
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
 return subprocess.run(['git','-c','core.fsmonitor=false','-c','core.autocrlf=false','-c','pack.threads=1','-c','index.threads=1',*args],
                        input=data,env=env,stdout=subprocess.PIPE,check=True).stdout
text=lambda *args:git(*args).decode('ascii').strip()
assert text('rev-parse','HEAD')==base and not text('diff','--cached','--name-only')
objects=Path(text('rev-parse','--git-path','objects')).resolve()
def apply(path,reverse=False):
 flags=['--cached','--whitespace=error-all']+(['--reverse'] if reverse else [])+[str(path)]
 git('apply','--check',*flags)
 git('apply',*flags)
 return text('write-tree')
def changed(tree):
 assert not git('diff','--cached','--check',tree)
 return sorted(text('diff','--cached','--name-only',tree).splitlines())
def match(names):
 payload=git('cat-file','--batch',data=''.join(':'+p+'\n' for p in names).encode())
 for p in names:
  head,payload=payload.split(b'\n',1)
  size=int(head.split()[-1])
  assert payload[:size]==Path(p).read_bytes(),p
  payload=payload[size+1:]
 assert not payload
with tempfile.TemporaryDirectory(prefix='proof-',dir=out) as directory:
 tmp=Path(directory)
 (tmp/'objects').mkdir()
 env.update(GIT_INDEX_FILE=str(tmp/'index'),GIT_OBJECT_DIRECTORY=str(tmp/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
 git('read-tree',base)
 assert apply(pre)==before
 prefix=changed(base)
 assert not set(prefix).intersection(lab)
 match(prefix)
 assert all(p in seal['files'] for p in prefix)
 lines=[]
 for p in lab:
  obj=git('hash-object','-w','--stdin',data=Path(p).read_bytes()).decode().strip()
  lines.append('100644 '+obj+'\t'+p+'\n')
 git('update-index','--index-info',data=''.join(lines).encode())
 after=text('write-tree')
 assert changed(base)==sorted(prefix+lab) and changed(before)==lab
 match(prefix+lab)
 print('Base',base,'encounter',before,'final',after)
 print('Added research files',len(lab),'prior files',len(prefix))
 for tree,label in [(base,'shoe.patch'),(before,'shoe-increment.patch')]:
  body=git('diff','--cached','--binary','--no-ext-diff','--no-textconv','--full-index',tree)
  assert body.decode('ascii').endswith('\n')
  for needle in [b'/Users/',b'.entire/',b'GIT binary patch',b'node_modules/',b'Football-phase1.']:
   assert needle not in body,needle
  dst=out/label
  if '--verify' in sys.argv:assert dst.read_bytes()==body
  else:
   with dst.open('xb') as f:f.write(body)
  anchor=text('rev-parse',tree+'^{tree}')
  assert apply(dst,True)==anchor
  git('read-tree',tree)
  assert apply(dst)==after
  assert changed(before)==lab and changed(base)==sorted(prefix+lab)
  match(prefix+lab)
  print('Verified apply, reverse, paths, whitespace, tree, bytes',label,len(body),sha(body))
 print(git('diff','--cached','--stat',before).decode())
