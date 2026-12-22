"""Manual paired audit of two frozen experiments. A test harness, not a shipping game."""
import json,subprocess as sp,sys,os,tempfile,hashlib,collections,resource,time
from pathlib import Path
e=Path(__file__).resolve().parent
p=e.parent
out=e/sys.argv[1]
out.mkdir(exist_ok=False)
root=Path.cwd()
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==base
defined={'ground':p/'turf/validation/turf.patch','reach':p/'reach/interpolation/reach.patch'}
asserts={'ground':'bc002bea0cf22eda06ab6b48827e6e9075fa8df6b5faaa755cc6d5b799bc44d4','reach':'5d16dc217f8f1e22fdd3a076ff1470bf8b86cdcbb273ba922a2a77329a7eac1f'}
for slug,path in defined.items():assert hashlib.sha256(path.read_bytes()).hexdigest()==asserts[slug]
keys=('eventHash','finalHash','coachHash')
hashes=lambda r:tuple(r[k] for k in keys)
known={r['result']['seed']:hashes(r['result']) for r in map(json.loads,(e/'reference24.jsonl').read_text().splitlines()) if r.get('stage')=='reference' and r['result']['seconds']==15}
summary={}
def run(name,*args):
 file=out/name
 c=sp.run(args,cwd=wd,stdout=sp.PIPE,stderr=sp.PIPE,timeout=65,env={**os.environ,'GIT_CEILING_DIRECTORIES':str(wd.parent)})
 file.write_bytes(c.stdout)
 if c.stderr:(out/(name+'.err')).write_bytes(c.stderr)
 if c.returncode:raise RuntimeError((name,c.returncode,c.stderr[:150]))
 return c.stdout
def cpu():
 t=resource.getrusage(resource.RUSAGE_CHILDREN);return t.ru_utime+t.ru_stime
print('node',sp.check_output(['node','-v'],text=True).strip(),flush=True)
for name,changes in [('reference',[]),('ground',['ground']),('reach',['reach']),('combined',['ground','reach'])]:
 with tempfile.TemporaryDirectory(prefix='football-pair-') as tmp:
  wd=Path(tmp).resolve()
  assert root not in wd.parents
  with tempfile.TemporaryFile(dir=wd) as f:
   sp.run(['git','archive',base],stdout=f,check=True)
   f.seek(0);sp.run(['tar','-xf','-'],cwd=wd,stdin=f,check=True)
  for s in changes:sp.run(['git','apply','--whitespace=error-all',str(defined[s])],cwd=wd,check=True,env={**os.environ,'GIT_CEILING_DIRECTORIES':str(wd.parent)})
  obs={}
  for seed in (83167,2201):
   command=['node','tools/play-match.ts','--seed',str(seed),'--seconds','15']
   r=json.loads(run(f'{name}-{seed}.json',*command))
   assert r['actors']==22 and r['tick']==300 and r['counts']['pass']>=1
   if name=='reference':assert hashes(r)==known[seed]
   if name=='combined':assert hashes(r)==hashes(json.loads(run(f'repeat-{seed}.json',*command)))
   obs[seed]=[r['events'],r['counts'].get('pass'),r['longestRestart'][0],r['eventHash'][:12]]
  if 'reach' in changes:
   grid=run(name+'-grid.json','node','research/phase1/reach/deliveries.ts','final')
   obs['same_grid']=grid==(p/'reach/interpolation/final.json').read_bytes()
   obs['same_grid_data']=json.loads(grid)==json.loads((p/'reach/interpolation/final.json').read_text())
   assert obs['same_grid_data']
  seq=json.loads(run(name+'-sequence.json','node',str(e/'sequences.mjs')))
  rows=[r for k in seq for r in k['rows']]
  obs['tags']=dict(collections.Counter(r['label'] for r in rows))
  obs['next']=dict(collections.Counter(r['outcome'] for r in rows if r['label']=='closing'))
  obs['total_cpu']=round(cpu(),2)
  summary[name]=obs
  print(name,obs,flush=True)
  (out/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
  if name=='combined':
   (wd/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
   errs=[]
   for log,cmd in [('typecheck',['node','node_modules/typescript/bin/tsc','--noEmit']),('suite',['node','--test','--test-concurrency=1',*sorted(str(t.relative_to(wd)) for t in (wd/'tests').glob('*.test.ts'))])]:
    try:run(log+'.log',*cmd)
    except RuntimeError as x:errs.append(str(x))
   print('suite:',(out/'suite.log').read_text().splitlines()[-8:],'cpu',round(cpu(),2))
   if errs:raise RuntimeError(errs)
