"""Manual evidence check after a completed handoff. Run from the reviewed repository."""
import argparse,hashlib,json,os,subprocess,tempfile
from pathlib import Path
root=Path(__file__).resolve().parent.parent
paths=json.loads((root/'receipts'/'checkout-map.json').read_text())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
args=argparse.ArgumentParser(description=__doc__)
args.add_argument('project')
args.add_argument('patch',nargs='*',type=Path)
opt=args.parse_args()
p=root/opt.project
work=Path(paths[opt.project])
def git(*cmd,cwd=work,**kwargs):
 return subprocess.check_output(['git',*cmd],cwd=cwd,**kwargs)
def rows(*cmd):
 return sorted(k.decode() for k in git(*cmd).split(b'\0') if k and not k.startswith(b'.entire/'))
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def digest(path):return sha(path) if path.is_file() else None
def matches(a,b):
 return not (a.is_symlink() or b.is_symlink()) and digest(a)==digest(b)
files=sorted(p.glob('*.patch')) if not opt.patch else opt.patch
if not files and not opt.patch:files=sorted(p.glob('*.diff'))
feedback=p/'feedback.json'
experiments=json.loads(feedback.read_text()) if feedback.is_file() else None
items=experiments if isinstance(experiments,list) else []
head=git('rev-parse','HEAD',text=True).strip()
modified=rows('diff','--name-only','-z',base,'--')
new=rows('ls-files','-z','--others','--exclude-standard','--')
out=dict(scope=opt.project,head=head,base=base,headMatches=head==base,handoff=(p/'HANDOFF.md').is_file(),array=isinstance(experiments,list),rounds=len(items),feedbackDigest=digest(feedback),changed=modified,new=new,patches=[],applied=False,mismatch=[],hazards=[])
print(opt.project,'base',out['headMatches'],'handoff',out['handoff'],'array',out['array'],'rounds',len(items),'changed',len(modified),'new',len(new))
if items:print('records',str([x.get('round',x.get('attempt','?')) if isinstance(x,dict) else '?' for x in items])[:180])
if not files:print('No source patch.')
else:
 with tempfile.TemporaryDirectory(prefix='football-manual-audit-') as tmp:
  tmp=Path(tmp).resolve()
  with tempfile.TemporaryFile(dir=tmp) as archive:
   subprocess.run(['git','archive',base],cwd=work,stdout=archive,check=True)
   archive.seek(0)
   subprocess.run(['tar','-xf','-'],cwd=tmp,stdin=archive,check=True)
  before={str(f.relative_to(tmp)):sha(f) for f in tmp.rglob('*') if f.is_file() and not f.is_symlink()}
  for patch in files:
   entry=dict(name=patch.name,sha256=sha(patch),bytes=patch.stat().st_size)
   out['patches'].append(entry)
   print(patch.name,entry['bytes'],'bytes',entry['sha256'][:12])
   content=patch.read_bytes()
   for key in [b'/Users/',b'/private/tmp/',b'GIT binary patch',b'new file mode 120000',b'node_modules/',b'.entire/',b'.env.local',b'-----BEGIN PRIVATE KEY']:
    if any(l.startswith(b'+') and key in l for l in content.splitlines()) or key in (b'GIT binary patch',b'new file mode 120000') and key in content:out['hazards'].append(key.decode())
   if 'new file mode 120000' in out['hazards']:break
   settings={**{k:v for k,v in os.environ.items() if not k.startswith('GIT_')},'GIT_CEILING_DIRECTORIES':str(tmp.parent)}
   check=subprocess.run(['git','apply','--check','--whitespace=error-all','-'],cwd=tmp,input=content,stderr=subprocess.PIPE,env=settings)
   if check.returncode:
    out['applyError']=check.stderr.decode(errors='replace')[:800]
    print(out['applyError'][:350])
    break
   subprocess.run(['git','apply','--whitespace=error-all','-'],cwd=tmp,input=content,check=True,env=settings)
  else:
   out['applied']=True
   after={str(f.relative_to(tmp)):sha(f) for f in tmp.rglob('*') if f.is_file() and not f.is_symlink()}
   delta=sorted(i for i in set(before)|set(after) if before.get(i)!=after.get(i))
   out['touched']=delta
   out['mismatch']=[k for k in delta if not matches(tmp/k,work/k)]
   out['excluded']=sorted(set(modified+new)-set(delta))
   print('applied',str(delta)[:580])
   print('mismatch',str(out['mismatch'])[:300],'omitted',str(out['excluded'])[:300],'review flags',str(out['hazards'])[:140])
(root/'receipts'/(opt.project+'-inspection.json')).write_text(json.dumps(out,indent=2)+'\n')
