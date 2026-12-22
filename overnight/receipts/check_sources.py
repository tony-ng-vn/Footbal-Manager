"""Manually check completed exchange files without modifying a repository."""
from pathlib import Path
import sys,json,subprocess,hashlib
p=Path(__file__).resolve().parent.parent
paths=json.loads((p/'receipts'/'checkout-map.json').read_text())
def g(args,root=None):
 return subprocess.run(['git',*args],cwd=root,capture_output=True,text=True)
assert g(['rev-parse','HEAD']).stdout.strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert not g(['diff','--name-only','HEAD']).stdout.strip()
for opt in sys.argv[1:]:
 slug=opt.split('/')[0]
 wd=p/opt
 patch=wd/(slug+'.patch')
 if not patch.exists():
  choices=list(wd.glob('*.patch'))
  if len(choices)!=1:
   print(opt,'choose patch', [i.name for i in choices]);continue
  patch=choices[0]
 data=patch.read_bytes()
 files=[i.split('\t')[-1] for i in g(['apply','--numstat',str(patch)]).stdout.splitlines()]
 forward=g(['apply','--check','--whitespace=error-all',str(patch)])
 reverse=g(['apply','--check','--reverse',str(patch)],paths[slug])
 rows=json.loads((wd/'feedback.json').read_text()) if (wd/'feedback.json').is_file() else []
 signal=[str(x) for x in (b'GIT binary patch',b'new file mode 120000',b'/Users/',b'/private/tmp/',b'-----BEGIN PRIVATE KEY',b'node_modules/',b'.entire/') if x in data]
 r=dict(work=opt,patch=str(patch.relative_to(p)),sha256=hashlib.sha256(data).hexdigest(),files=files,applies=not forward.returncode,reverse_applies=not reverse.returncode,forwardIssue=forward.stderr[:300],reverseIssue=reverse.stderr[:300],checkPaths=signal,feedbackEntries=len(rows),handoff=(wd/'HANDOFF.md').is_file())
 print(opt,'ok' if r['applies'] else 'check', 'reverse' if r['reverse_applies'] else 'drift',len(files),'files',len(rows),'entries',signal,(forward.stderr[:120] if forward.returncode else ''))
 dest=p/'receipts'/(opt.replace('/','-')+'-source.json')
 dest.write_text(json.dumps(r,indent=2)+'\n')
