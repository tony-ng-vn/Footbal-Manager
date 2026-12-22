"""Generate binary-safe complete and incremental diffs in ignored scratch. No worktree or index writes."""
import os,subprocess,json,datetime,hashlib,tempfile
from pathlib import Path
O=Path(os.environ['O']); F=O.parent; A=Path(os.environ['A']); L=A/'stop'
frozen=json.loads((F/'FREEZE.json').read_bytes())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def git(*args):return subprocess.check_output(['git',*map(str,args)])
def sha(data):return hashlib.sha256(data).hexdigest()
def read(d):return {p.relative_to(d):p.read_bytes() for p in sorted(d.rglob('*.ts'))}
def write(d,src):
 d.mkdir(exist_ok=False,parents=True)
 for p,b in src.items():
  f=d/p; f.parent.mkdir(parents=True,exist_ok=True); f.write_bytes(b)
def hashes(files):return {str(k):sha(v) for k,v in sorted(files.items())}
assert git('rev-parse','HEAD').decode().strip()==frozen['base']==base
assert not git('diff','--name-only',base,'--','src','tests')
assert git('check-ignore',L/'work/src')
src=read(L/'work')
stock={p:git('show',base+':'+str(p)) for p in src if p.exists()}
old=read(A/'verified')
assert hashes(old)==frozen['full']['files']
assert sha((F/'full.patch').read_bytes())==frozen['full']['sha256']
old={**stock,**old}
prev=read(A/'single')
assert hashes(prev)==frozen['solver']['files']
rules=Path('src/small-match/rules')
ankle=Path('src/small-match/ankle.ts')
solver={**prev,ankle:stock[ankle]+b'\nexport { footMass }\n'}
for p in [rules/'compression.ts',Path('tests/driver.test.ts')]:
 solver[p]=src[p]
assert solver[rules/'compression.ts']==(L/'r9'/rules/'compression.ts').read_bytes()
solverbase={p:b for p,b in stock.items() if p in solver}
out={'base':base,'generatedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'parent':frozen['full']['sha256']}
def generate(key,start,goal,folder=None):
 with tempfile.TemporaryDirectory(dir=L,prefix='diff-') as tmp:
  tmp=Path(tmp).resolve().relative_to(Path.cwd())
  a=tmp/'before'; b=tmp/'after'
  write(a,start);write(b,goal)
  assert set(start)<=set(goal)
  data=bytearray()
  for p in sorted(goal):
   run=subprocess.run(['git','diff','--binary','--no-index','--full-index',str(a/p) if p in start else '/dev/null',str(b/p)],stdout=subprocess.PIPE)
   assert run.returncode in [0,1]
   data.extend(run.stdout.replace((str(a)+'/').encode(),b'').replace((str(b)+'/').encode(),b''))
  assert not any(w in data for w in [b'artifacts/',b'/Users/',b'\r'])
  path=O/(key+'.patch')
  if path.exists():assert path.read_bytes()==data
  else:path.write_bytes(data)
  if folder:git('apply','--check','--cached','--whitespace=error-all',path)
  else:
   # Verify both parts in sequence, including every preexisting path.
   basefiles=Path(tmp)/'stack'
   write(basefiles,stock)
   for part in [F/'full.patch',path]:
    git('apply','--no-index','--directory='+str(basefiles),'--whitespace=error-all',part)
   assert read(basefiles)==src
  args=['apply','--no-index','--directory='+str(a),'--whitespace=error-all']
  git(*args,'--check',path);git(*args,path);assert read(a)==goal
  git(*args,'--reverse',path);assert read(a)==start
  if folder:
   if (L/folder).exists():assert read(L/folder)==goal
   else:write(L/folder,goal)
  out[key]={'from':base if folder else out['parent'],'sha256':sha(data),'bytes':len(data),'files':hashes(goal),'applied':True,'reversed':True}
  print(key,'SHA256',sha(data),'bytes',len(data),'verified apply and reverse')
generate('solver',solverbase,solver,'solver-only')
generate('full',stock,src,'candidate')
generate('incremental',old,src)
contact=rules/'contact.ts'
guards=lambda s:[l.strip() for l in s.decode().splitlines() if '++impacts >' in l or 'impacts = 0' in l]
assert guards(stock[contact])==guards(src[contact]) and len(guards(src[contact]))==3
out['guards']=guards(src[contact]);print('Guard statements unchanged',out['guards'])
out['checks']={p.name:sha(p.read_bytes()) for p in sorted(O.glob('*.mjs'))}
out['checks']['PROTOCOL.md']=sha((O/'PROTOCOL.md').read_bytes())
if (O/'FREEZE.json').exists():
 before=json.loads((O/'FREEZE.json').read_bytes());out['generatedUTC']=before['generatedUTC']
 # Extra post-freeze diagnostics are separately checksummed. Never
 # refresh or delete a frozen validation script to replay the freeze.
 extra=set(out['checks'])-set(before['checks'])
 assert extra <= {'restart-check.mjs','recheck.mjs','dense.mjs'}
 out['checks']={k:out['checks'][k] for k in before['checks']}
 assert before==out
else:(O/'FREEZE.json').write_text(json.dumps(out,indent=2)+'\n')
