"""Build and exercise the complete study patch without touching the real index."""
import hashlib,json,os,subprocess,tempfile
from pathlib import Path
D=Path(__file__).resolve().parent
older=D.parent
source=Path(os.environ['L'])
root=source.parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
patch=D/'changes.patch'
def run(*args, **kwargs):
 return subprocess.run(args, check=True, **kwargs)
def sha(p):
 return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(older/'perception.patch')=='1155ded8c1f15d42c03d43ee736a10505d6af73e4845ffb6746852c525458754'
assert sha(older/'HANDOFF.md')=='da0fc768a64c563b6dd703636d239f2e6595d2d34c04a5375edf4861365c8077'
assert run('git','rev-parse','HEAD',capture_output=True).stdout.decode().strip()==base
feedback=json.loads((D/'feedback.json').read_text())
assert [row['round'] for row in feedback]==list(range(1,21))
assert all(all(row.get(key) for key in ['hypothesis','change','command','inputs','outcome','feedback','decision','next']) for row in feedback)
print('Feedback rows',len(feedback))
run('git','diff','--quiet',base,'--','src','research/contact/drills.ts')
run('shasum','-a','256','-c',D/'frozen.sha256',stdout=subprocess.DEVNULL)
run('shasum','-a','256','-c',older/'sources.sha256',stdout=subprocess.DEVNULL)
run('shasum','-a','256','-c','evidence.sha256',cwd=older,stdout=subprocess.DEVNULL)
print('Verified frozen study, prior source, prior patch, prior reports and gameplay files.')
with patch.open('wb') as f:
 f.write((older/'perception.patch').read_bytes())
 for p in sorted(source.iterdir()):
  assert p.is_file() and p.suffix in ('.md','.mjs')
  proc=subprocess.run(['git','diff','--no-index','--binary','--full-index','--','/dev/null',str(p)],stdout=f)
  assert proc.returncode==1
assert '/Users/' not in patch.read_text() and '/private/tmp/' not in patch.read_text()
run('git','apply','--check','--reverse',patch)
with tempfile.TemporaryDirectory(prefix='verify-',dir=D) as temp:
 t=Path(temp)
 index=dict(os.environ,GIT_INDEX_FILE=str(t/'private-index'))
 run('git','read-tree',base,env=index)
 run('git','apply','--check','--cached','--whitespace=error-all',patch,env=index)
 print('Whole patch applies to base and reverses on working source.')
 # Export a small source-only tree, with no linked Git checkout, caches or dependencies.
 arch=t/'study.tar'
 run('git','archive','-o',arch,base,'src','research/contact/drills.ts')
 run('tar','-xf',arch,'-C',t)
 run('git','apply','--whitespace=error-all',patch,cwd=t)
 def tree(p): return {str(x.relative_to(p)):sha(x) for x in p.rglob('*') if x.is_file()}
 assert tree(t/root)==tree(root)
 print('Byte-identical source files',len(tree(root)))
 def replay(script,file,*args):
  out=run('node','--single-threaded',source/script,*args,cwd=t,capture_output=True).stdout
  assert out==(D/file).read_bytes(), file
  print('Byte-identical replay',file,sha(D/file))
 replay('witness.mjs','bounded.json')
 replay('runner.mjs','runner.json')
 replay('causal.mjs','controls.json','stock','memory','defer','endpoint')
 replay('report.mjs','report.json',str(D))
print('Patch bytes',patch.stat().st_size,'SHA256',sha(patch))
(D/'validation.md').write_bytes((source/'RESULTS.md').read_bytes())
with (D/'study.sha256').open('w') as out:
 for p in sorted(D.iterdir()):
  if p.name in ('cpu.jsonl','admissions.jsonl','study.sha256','HANDOFF.md','verification.log'): continue
  if p.is_file() and p.stat().st_size and p.suffix in ('.json','.md','.patch','.sha256'):
   print(sha(p),p.name,sep='  ',file=out)
rows=[json.loads(line) for line in (D/'cpu.jsonl').read_text().splitlines()]
print('Previous metered payloads, CPU, charged and longest duration',len(rows),sum(q['cpu'] for q in rows),rows[-1]['total'],max(r['wall'] for r in rows))
