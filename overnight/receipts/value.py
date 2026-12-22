"""Create one reciprocal exchange or negative control. Keep original inputs, compact evidence, no clone or install."""
from pathlib import Path
import json, gzip, subprocess as sp, tempfile, sys, hashlib, shutil, os, resource, time, re
HERE=Path(__file__).resolve().parent
BASE='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def H(data):return hashlib.sha256(data).hexdigest()
def read(path):return json.loads(path.read_bytes())
def source():
 raw=(HERE/'match-check.mjs').read_text()
 a=raw.index("if(mode==='swap')")
 b=raw.index("let start=performance.now()")
 assert a<b
 return raw[:a]+(HERE/'one-value.mjs').read_text()+raw[b:].replace(' assert.equal(f.tick,samples++)',' inspectStart(f)\n assert.equal(f.tick,samples++)')+'\nassert.equal(initial,JSON.stringify(c))\nassert.equal(starts.length,2)\nwriteFileSync("starts.json",JSON.stringify(starts),{flag:"wx"})\n'
def run(mode,seed):
 assert (mode=='000Z' and seed==83167) or (re.fullmatch('(000|110|111)[WLPDS]',mode) and 9898100<=seed<=9898107)
 assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==BASE
 assert not sp.check_output(['git','diff','--name-only','HEAD'])
 m=read(HERE/'joint-freeze.json')
 patch=HERE.parent/'Joint.patch';assert H(patch.read_bytes())==m['patch']=='9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7'
 node=sp.check_output(['node','-v'],text=True).strip();assert node=='v24.13.0'
 src=source();assert H((HERE/'match-check.mjs').read_bytes())==read(HERE/'full/joint/83167/manifest.json')['probe']
 start=time.monotonic()
 out=HERE/'factor'/mode/str(seed)
 assert not out.exists()
 with tempfile.TemporaryDirectory(prefix='foot-prior-') as temp:
  wd=Path(temp).resolve()
  assert Path.cwd() not in wd.parents
  with sp.Popen(['git','archive',BASE,'--','src','tests','package.json'],stdout=sp.PIPE) as child:
   sp.run(['tar','-xf','-','-C',temp],stdin=child.stdout,check=True)
  assert child.returncode==0
  env={**os.environ,'GIT_CEILING_DIRECTORIES':str(wd.parent)}
  sp.run(['git','apply','--whitespace=error-all',str(patch)],cwd=temp,env=env,check=True)
  for name,h in m['after'].items():assert H((wd/name).read_bytes())==h
  (wd/'record.mjs').write_text(src)
  cmd=['node','--single-threaded','record.mjs',str(seed),mode]
  result=sp.run(cmd,cwd=temp,env=env,capture_output=True,text=True,timeout=86)
  if result.returncode:raise RuntimeError(result.stderr[-1150:])
  summary=read(wd/'summary.json'); extra=read(wd/'extra.json')
  ev=gzip.decompress((wd/'events.json.gz').read_bytes());changes=(wd/'changes.json').read_bytes()
  path=gzip.decompress((wd/'paths.json.gz').read_bytes());points=json.loads(path)
  assert H(ev)==summary['eventHash'] and H(changes)==summary['coachHash']
  assert len(json.loads(ev))==summary['events'] and mode==summary['mode'] and seed==summary['seed'] and summary['samples']==len(points)
  assert extra['samples']==108001 and summary['tick']==108000 and len(points[0])==47
  endpoints=read(wd/'starts.json')
  assert len(endpoints)==2 and all(len(g)==22 for g in endpoints)
  comparison=None
  if seed in [2201,2202,2203,2204,2205,83167]:
   ref=HERE/'full'/('joint' if mode[0]=='0' else 'joint-swap')/str(seed)
   base=gzip.decompress((ref/'paths.json.gz').read_bytes());x=json.loads(base)
   assert x[0][0]>=0 and len(x[0])==47
   if mode[:3] in ('000','111'):
    s=read(ref/'summary.json')
    for name in ('score','events','counts','eventHash','coachHash','finalHash'):assert s[name]==summary[name],name
    assert H(base)==H(path) and extra['frameHash']==read(ref/'extra.json')['frameHash']
    comparison=ref.parent.name
  dest=['events.json.gz','changes.json','fixture.json','extra.json','summary.json']
  record=dict(seed=seed,mode=mode,base=BASE,node=node,patch=m['patch'],runner=H(Path(__file__).read_bytes()),source=H(src.encode()),
   command=cmd,path=H(path),start=endpoints,bytesDiscarded=sum(x.stat().st_size for x in wd.rglob('*') if x.is_file() and x.name not in dest),comparison=comparison,
   hashes={n:H((wd/n).read_bytes()) for n in dest})
  out.mkdir(exist_ok=False,parents=True)
  for name in dest:shutil.move(wd/name,out/name)
 assert not wd.exists()
 usage=resource.getrusage(resource.RUSAGE_CHILDREN);record.update(seconds=time.monotonic()-start,cpu=usage.ru_utime+usage.ru_stime)
 with (out/'passed.json').open('x') as f:json.dump(record,f,indent=1)
 print(seed,mode,summary['counts'].get('shoot',[0,0]),summary['score'],round(record['cpu'],2),comparison)
if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]))
