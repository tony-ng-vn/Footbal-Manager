"""Recount geometric movement in the wider event data using direct projections and distance differences."""
from pathlib import Path
from math import hypot,dist,isfinite,isclose
from collections import Counter
import csv,sys,json,gzip,hashlib
D=Path(__file__).resolve().parent
read=lambda f:json.loads((D/f).read_bytes())
def xy(r,k):return 105*float(r[k]),68*float(r[k+1])
def same(a,b):assert isclose(a,b,abs_tol=1e-7),(a,b)
def projection(p,q,a,b):
 # Signed difference of the two projected coordinates, without constructing a direction vector.
 x=lambda v:(dist(v,a)**2-dist(v,b)**2)/(2*dist(a,b))
 return x(q)-x(p)
def direct(k):
 source=read(f'arrival-tracked{k}.json')
 with (D/f'arrival-events-{k}.csv').open() as f:
  events=list(csv.reader(f))[1:]
 sets={(r[0],r[3],r[4]) for r in events if r[1]=='SET PIECE'}
 req=set()
 pairs=[]
 for e in events:
  if not (e[1]=='PASS' and e[8] and e[9] and e[8]!=e[9]):continue
  if (e[0],e[3],e[4]) in sets or any(x in e[2] for x in ['HEAD','GOAL KICK','CLEARANCE']):continue
  a,b=xy(e,10),xy(e,12)
  t,u=int(e[4]),int(e[6])
  if not (20<=u-t<=112 and 8<=dist(a,b)<=16 and 6<=(25*dist(a,b))/(u-t)<=14):continue
  req.update(range(t-10,u+1))
  pairs.append((e,t,u,a,b))
 raw={};ids={}
 for team in ['Home','Away']:
  file=Path('/tmp/fmreview/real')/f'met_{k}_{team}.csv'
  assert hashlib.sha256(file.read_bytes()).hexdigest()==source['sha256'][team]
  with file.open() as f:
   rows=csv.reader(f);next(rows)
   ids[team]={int(c):i for i,c in enumerate(next(rows)) if c}
   next(rows)
   raw[team]={int(r[1]):r for r in rows if int(r[1]) in req}
 result=[]
 for e,t,u,a,b in pairs:
  side=e[0];op='Away' if side=='Home' else 'Home'
  i=ids[side][int(e[9][6:])]
  pos=lambda k,j=i:xy(raw[side][k],j)
  if any(raw[side][j][0]!=e[3] or not isfinite(sum(pos(j))) for j in range(t-10,u+1)):continue
  if dist(pos(u),pos(u,-2))>2 or dist(pos(t,-2),a)>2 or dist(pos(u,-2),b)>2:continue
  if not .2<=dist(pos(u-15,-2),pos(u-5,-2))<=14:continue
  if max(dist(pos(u-15),pos(u-5)),dist(pos(t-10),pos(t)))>4.4:continue
  y=raw[op][t]
  rivals=[xy(y,i) for i in ids[op].values() if isfinite(sum(xy(y,i)))]
  assert len(rivals)==11
  result.append([dist(a,b),min(dist(pos(t),x) for x in rivals),projection(pos(t),pos(u),a,b),2.5*projection(pos(t-10),pos(t),a,b)])
 rows=read(f'space-game{k}.json')['rows']
 for v,r in zip(result,rows,strict=True):
  for x,key in zip(v,('length','d','strain','inward')):same(x,r[key])
 return result
def simulated(suffix):
 v=[]
 for seed in (83167,2201,2202,2203,2204,2205):
  name=str(seed)+suffix
  f=json.loads(gzip.decompress((D/f'run-cues{name}.json.gz').read_bytes()))
  fs=read(f'space-{name}.json')
  assert fs['digest']==f['digest']
  saved={r['time']:r for r in fs['rows']}
  assert len(saved)==len(fs['rows'])
  for e in f['reads']:
   a,b=e['start'],e['end'];length=dist(a,b)
   if not (8<=length<=16 and 6<=length/(e['time']-e['release'])<=14):continue
   r=saved.pop(e['release'])
   p=e['launch']['receiver']
   assert r['id']==e['actor'] and r['n']==11
   x=projection(p,e['receiverEnd'],a,b)
   z=2.5*projection(e['route'][0][2:4],p,a,b)
   same(x,r['strain']);same(z,r['inward'])
   if seed==2201 and not suffix and e['k']==94:
    film=read('space-episode.json')
    assert e['actor']==film['receiver'] and e['release']==film['release']
    same(r['d'],film['gap'])
    print('independently checked initial separation in Player Lab',round(r['d'],5))
   v.append([length,r['d'],x,z])
  assert not saved
 if not suffix:assert any(r[1]==read('space-episode.json')['gap'] for r in v)
 return v
def brief(v):
 a=[x for x in v if x[1]>=4]
 b=[x for x in a if x[3]>-1]
 return [[sum(x[2]<=-1 for x in group),len(group)] for group in (v,a,b)]
if __name__=='__main__':
 groups={str(k):direct(k) for k in [1,2]}
 for suffix in ['','-flip','-swap']:groups[suffix or 'stock']=simulated(suffix)
 output={k:brief(v) for k,v in groups.items()}
 print(output)
 if '--verify' in sys.argv:assert read('space-second.json')==output
 else:
  with (D/'space-second.json').open('x') as fp:json.dump(output,fp,indent=1)
