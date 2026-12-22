"""No-instrumentation cross-check of the combined patch. No tracked files are written."""
from pathlib import Path
import subprocess as sp, tempfile, json, hashlib, os, re,sys
p=Path(__file__).resolve().parent
f=p.parent/'Joint.patch'
seal=json.loads((p/'joint-freeze.json').read_text())
def sha(q):return hashlib.sha256(q.read_bytes()).hexdigest()
def run(stage):
 assert stage in ('official','source','baseline')
 prefix=p/f'joint-{stage}'
 target=prefix.with_suffix('.json')
 assert not target.exists()
 assert sha(f)==seal['patch']=='9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
 assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==seal['base']
 assert not sp.check_output(['git','diff','--name-only','HEAD'])
 with tempfile.TemporaryDirectory(prefix='wEO9Cj-confirm-') as td:
  d=Path(td)
  with sp.Popen(['git','archive',seal['base']],stdout=sp.PIPE) as ar:
   sp.run(['tar','-xf','-','-C',td],stdin=ar.stdout,check=True)
  assert ar.returncode==0
  for name,v in seal['before'].items():assert sha(d/name)==v
  args=['git','apply','--whitespace=error-all']
  if stage=='baseline':args.append('--include=tests/**')
  sp.run([*args,'--check',f],cwd=d,check=True)
  sp.run([*args,f],cwd=d,check=True)
  for name,v in seal['after'].items():
   assert sha(d/name)==(seal['before'][name] if name.startswith('src/') and stage=='baseline' else v)
  names=[name for name in seal['after'] if name.startswith('tests/')]
  # Three affected suites only here. Full suites at receipts/package-joint-test01.
  node=sp.check_output(['node','-v'],text=True).strip()
  assert node.startswith('v24.')
  cmd=['node','tools/play-match.ts','--seed','83167'] if stage=='official' else ['node','--test','--test-concurrency=1','--test-reporter=tap',*names]
  with prefix.with_suffix('.log').open('xb') as log:
   rc=sp.run(cmd,cwd=d,stdout=log,stderr=sp.STDOUT,timeout=68).returncode
  output=prefix.with_suffix('.log').read_text()
  info=dict(stage=stage,patch=sha(f),node=node,cmd=cmd,runner=sha(Path(__file__)),output=sha(prefix.with_suffix('.log')),rc=rc)
  if stage=='official':
   assert rc==0,output[-400:]
   raw=json.loads(output.strip());saved=json.loads((p/'full/joint/83167/summary.json').read_text())
   for key in ('seed','tick','score','events','counts','eventHash','finalHash','coachHash'):
    assert raw[key]==saved[key],(key,str(raw[key])[:160],str(saved[key])[:160])
   assert raw['actors']==22 and raw['keepers']==['home-1','away-1'] and raw['seconds']==5400
   info['result']=raw
  else:
   failed=re.findall(r'^not ok \d+ - (.*)$',output,flags=re.M)
   stats={k:int(v) for k,v in re.findall(r'^# (tests|fail|pass|skipped|cancelled|todo) (\d+)',output,flags=re.M)}
   info.update(failed=failed,tests=stats)
   assert stats['tests']==stats['pass']+len(failed)>4 and len(failed)==stats['fail'],stats
   assert all(stats[k]==0 for k in ['cancelled','skipped','todo'])
   if stage=='baseline':
    assert rc and len(failed)==4 and all(any(t.startswith(x) for t in failed) for x in ('lab and match agree','a settling landing','a compressed front runner','a stopped forecast')),failed
   else:assert not failed and not rc
  info['removed']=sum(x.stat().st_size for x in d.rglob('*') if x.is_file() and not x.is_symlink())
 assert not d.exists()
 with target.open('x') as w:json.dump(info,w,indent=1)
 print(stage,node,info.get('tests',info.get('result',{}).get('score')),info['removed'],'bytes removed')
if __name__=='__main__':run(sys.argv[1])
