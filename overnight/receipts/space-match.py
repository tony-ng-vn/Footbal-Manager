from spacecalc import *
from retention import SEEDS
import subprocess
def one(seed,arm):
 j=key(arm,seed)
 dest=f'space-{j}.json'
 assert not (D/dest).exists()
 v=read(f'run-sim{j}.json')
 raw=(D/f'run-cues{j}.json.gz').read_bytes()
 assert hashlib.sha256(raw).hexdigest()==v['sha256'] and not v['truncated']
 group=json.loads(gzip.decompress(raw))
 assert group['digest']==read(f'arrival-sim{j}.json')['audit']['match']['prefix']
 frames=sorted({t for r in group['reads'] for t in (r['k']-8,r['k']-1,r['k'],r['e'])})
 par=dict(seed=seed,arm=arm,frames=frames,digest=group['digest'])
 run=subprocess.run(['node','--single-threaded',str(D/'space-frames.mjs')],input=json.dumps(par),text=True,capture_output=True)
 if run.returncode:raise AssertionError(run.stderr[:500])
 out=json.loads(run.stdout)
 assert out['digest']==group['digest']
 rows=[]
 for r,h in zip(group['reads'],v['summary'],strict=True):
  assert r['time']==h['time'] and r['actor']==h['actor']
  q=r['actor']
  def at(n):return out['out'][str(n)]
  def rivals(n):return {i:complex(*x) for i,x in at(n)[2].items() if i.split('-')[0]!=q.split('-')[0]}
  k=r['k']; route=r['route']
  for n in [k-8,k-1,k,r['e']]:
   assert at(n)[2][q]==route[n-k+8][2:4]
   assert abs(len(rivals(n))-11)==0
  assert at(k)[:2]==r['launch']['ball'] and at(r['e'])[:2]==r['ballEnd']
  tracked=complex(*at(k)[:2]),complex(*at(r['e'])[:2])
  pts=[complex(*route[i][2:4]) for i in (0,8,-13,-5)]
  a=describe(complex(*r['start']),complex(*r['end']),pts,complex(*r['receiverEnd']),r['release'],r['time'],True,tracked,complex(*at(k-1)[2][q]),rivals(k-8),rivals(k),named=h['same'],time=r['release'],id=q)
  assert abs(a['lead']-h['hitLead'])<1e-7 and a['n']==11
  rows.append(a)
 ok=report(rows)
 saved(dest,dict(arm=arm,seed=seed,n=len(rows),digest=out['digest'],frames=len(frames),rows=ok))
 print(j,len(rows),len(ok),flush=True)
if __name__=='__main__':
 assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
 assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
 arm=sys.argv[1]
 assert arm in ['base','flip','swap']
 seeds=list(map(int,sys.argv[2:]))
 assert 1<=len(seeds)<=3 and all(seed in SEEDS for seed in seeds)
 for seed in seeds:one(seed,arm)
