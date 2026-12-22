"""Stress the return diagnostic with other endpoint intervals and temporal smoothing."""
import numpy as np
import pace, json, zipfile
from pathlib import Path
def band(pos,length,keep):
 a=pos[length:-length]-pos[:-2*length]
 b=pos[2*length:]-pos[length:-length]
 before=pace.norm(a)/length
 after=pace.norm(b)/length
 projected=np.sum(a*b,axis=-1)/np.maximum(1e-9,pace.norm(a))/length
 e=keep&(before>=3)&(before<5)&(after<=10)
 r=projected<=-1
 return e,r
def summarize(t,half,pos,b):
 spread=np.full(pos.shape[:2],np.inf)
 for j in range(pos.shape[1]):
  ds=pace.norm(pos-pos[:,j:j+1])
  ds[:,j]=np.inf
  ds[~np.isfinite(ds)]=np.inf
  spread[:,j]=np.min(ds,axis=1)
 ok=(spread>=3)&(pace.norm(pos-b[:,None,:])>5)&np.all(np.abs(b)<=[52.5,34],axis=-1)[:,None]
 tick=(np.abs(np.diff(t)-1)<1e-5)&(np.diff(half)==0)
 active=pace.norm(np.diff(b,axis=0))>1
 all_windows=lambda data,k:np.all(np.lib.stride_tricks.sliding_window_view(data,k,axis=0),axis=-1)
 result={}
 for length in (1,2):
  for depth in (0,1,2):
   trimmed=pos[depth:len(t)-depth]
   f=pos
   for _ in range(depth):f=.25*f[:-2]+.5*f[1:-1]+.25*f[2:]
   valid=all_windows(ok[depth:len(t)-depth],2*length+1)
   valid&=all_windows(active[depth:len(t)-1-depth],2*length)[:,None]
   valid&=all_windows(tick,2*length+2*depth)[:,None]
   valid&=all_windows(np.isfinite(pos).all(axis=-1),2*(length+depth)+1)
   e0,r0=band(trimmed,length,valid)
   e,r=band(f,length,valid)
   result[f"leg{length}-mix{depth}"]=dict(raw=int(e0.sum()),back=int((e0&r0).sum()),filtered=int(e.sum()),filtered_back=int((e&r).sum()),same_keys_back=int((e0&r).sum()),both=int((e0&e).sum()),persistence=int((e0&r0&r).sum()))
 return result
# Reuse the same input loader and checks, swapping only the external diagnostic.
if __name__=="__main__":
 hashes={Path(x.split(maxsplit=1)[1]).name:x.split()[0] for x in (pace.root/'validation/inputs.sha256').read_text().splitlines() if x.strip()}
 assert pace.digest(pace.archive)==hashes['raw.zip']
 pace.estimate=summarize
 control=np.array([[[0.,0.]],[[4.,0.]],[[1.,0.]]])
 assert (band(control,1,True)[0]&band(control,1,True)[1]).all()
 with zipfile.ZipFile(pace.archive) as z:
  out={"tracked":[pace.tracked(i,hashes) for i in (1,2)],"base":[pace.simulated(z,seed,"base") for seed in (83167,2201,2202,2203,2204,2205)]}
 for a,arr in out.items():
  data=pace.combine(arr)
  assert data["leg1-mix0"]["back"]==json.loads((pace.base/f'pace-{a}.json').read_text())["total"]["clear"]["return"]
  for k,r in data.items():print(a,k,*(r[j] for j in ("raw","back","filtered","filtered_back","same_keys_back","both")))
 p=pace.base/"pace-pressure.json"
 p.open("x").write(json.dumps({"records":out,"total":{k:pace.combine(v) for k,v in out.items()}},indent=2)+"\n")
