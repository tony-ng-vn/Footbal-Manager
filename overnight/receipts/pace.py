"""Lead's retrospective measurement. It never runs or alters the simulator."""
import json, hashlib, zipfile, itertools, sys, os, resource
import numpy as np
from pathlib import Path
base=Path(__file__).resolve().parent
root=base.parent
archive=root.parent/'Football-audit-fa0d8af'/'raw.zip'
def digest(path):
 with path.open("rb") as fin:
  d=hashlib.sha256()
  for b in iter(lambda:fin.read(131072),b""):d.update(b)
  return d.hexdigest()
def norm(v):return np.sqrt(np.sum(v*v,axis=-1))
def all3(mask):return mask[:-2]&mask[1:-1]&mask[2:]
def estimate(t,period,p,b):
 delta=np.diff(p,axis=0)
 distance=norm(delta)
 valid=(np.abs(np.diff(t)-1)<1e-5)&(np.diff(period)==0)&(norm(np.diff(b,axis=0))>1)
 inside=np.all(np.abs(b)<=np.array([52.5,34]),axis=-1)
 valid&=inside[:-1]&inside[1:]
 u=distance[:-1]
 v=distance[1:]
 at=(valid[:-1]&valid[1:])[:,None]&np.isfinite(u)&np.isfinite(v)
 trimmed=at&(u<=10)&(v<=10)
 to_ball=norm(p-b[:,None,:])
 nearest=np.full(to_ball.shape,np.inf)
 # Keep at most one player's set of comparison distances at a time.
 for j in range(p.shape[1]):
  d2=p-p[:,j:j+1,:]
  d=np.sum(d2*d2,axis=-1)
  d[:,j]=np.inf
  d[~np.isfinite(d)]=np.inf
  nearest[:,j]=np.sqrt(np.min(d,axis=1))
 clear=all3((to_ball>5)&(nearest>=3))
 moderate=(u>=3)&(u<5)
 projection=np.sum(delta[:-1]*delta[1:],axis=-1)/np.maximum(1e-10,u)
 both=at&clear&moderate&(v>=3)&(v<5)
 audit=dict(a=int(both.sum()),r=int((both&(projection/v.clip(min=1e-9)<=.5)).sum()))
 def summary(filter,band=moderate):
  all_exposed=trimmed&filter
  e=all_exposed&band
  advance=e&(projection>=1)
  back=e&(projection<=-1)
  other=e&~advance&~back
  vals=dict(observations=int(all_exposed.sum()),slow=int((all_exposed&(u<1)).sum()),fast=int((all_exposed&(u>=5.5)).sum()),
    entries=int(e.sum()),advance=int(advance.sum()),settle=int((other&(v<1)).sum()),across=int((other&(v>=1)).sum()))
  vals['return']=int(back.sum())
  assert vals['entries']==sum(vals[k] for k in ('advance','settle','across','return'))
  return vals
 parity=np.floor(t[1:-1]+.00001).astype(int)[:,None]%2
 return dict(original=audit,invalid=int((at&~trimmed).sum()),clear=summary(clear),far=summary(all3((to_ball>12)&(nearest>=3))),
   near=summary(to_ball[1:-1]<=5),spaced=summary(all3((to_ball>5)&(nearest>=5))),anywhere=summary(True),
   odd=summary(clear&(parity==1)),even=summary(clear&(parity==0)),slower=summary(clear,(u>=2)&(u<3)))
def tracked(game,hashes):
 positions=[]
 for side in ("Home","Away"):
  f=Path("/tmp/fmreview/real")/f"met_{game}_{side}.csv"
  assert digest(f)==hashes[f.name]
  with f.open() as stream:d=np.loadtxt(itertools.islice(stream,3,None,25),delimiter=',')
  if positions: assert np.array_equal(prefix,d[:,:3])
  else:prefix=d[:,:3]
  positions.append(d[:,5:-2].reshape(len(d),-1,2)*[105,68]-[52.5,34])
 return estimate(d[:,2],d[:,0],np.concatenate(positions,axis=1),d[:,-2:]*[105,68]-[52.5,34])
def simulated(z,seed,arm):
 d=np.array(json.loads(z.read(f"runs/{seed}-{arm}-paths.json")))
 keep=[j for j in range(22) if j%11]
 return estimate(d[:,0],d[:,0]>=2700,d[:,3:].reshape(len(d),22,2)[:,keep],d[:,1:3])
def combine(vals):
 return {test:{k:sum(r[test][k] for r in vals) for k in vals[0][test]} if type(vals[0][test])==dict else sum(r[test] for r in vals) for test in vals[0]}
if __name__=="__main__":
 requested=sys.argv[1:]
 seeds=(2201,2202,2203,2204,2205,83167)
 hashes={Path(x.split(maxsplit=1)[1]).name:x.split()[0] for x in (root/'validation/inputs.sha256').read_text().splitlines() if x.strip()}
 assert digest(archive)==hashes['raw.zip']
 with zipfile.ZipFile(archive) as z:
  for arm in requested:
   assert arm in ('tracked','base','flip','swap')
   dst=base/f"pace-{arm}.json"
   if dst.exists():raise ValueError("Keep previous test")
   if arm=='tracked':games={i:tracked(i,hashes) for i in (1,2)}
   else:games={i:simulated(z,i,arm) for i in seeds}
   combined=combine(list(games.values()))
   if arm=='tracked':assert combined['original']==dict(a=11516,r=19),combined['original']
   if arm=='base':assert combined['original']==dict(a=10454,r=2959),combined['original']
   evidence=dict(games=games,total=combined,source=digest(Path(__file__)))
   dst.write_text(json.dumps(evidence,indent=2)+'\n')
   print(arm,combined['original'],combined['clear'],"trimmed",combined["invalid"])
 u=resource.getrusage(resource.RUSAGE_SELF)
 print('single command cpu',round(u.ru_stime+u.ru_utime,3),'peak native memory unit',u.ru_maxrss)
