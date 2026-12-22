"""Measure how much space the receiver had when the ball left the passer."""
from pathlib import Path
from collections import Counter,defaultdict
from statistics import median
import sys,hashlib,math,gzip,json
from runline import D,dot
from runcheck import addrow,analyze
from runline import measure
from math import isfinite
def read(name):
 return json.loads((D/name).read_bytes())
def saved(name,obj):
 with (D/name).open('x') as f:json.dump(obj,f,separators=(',',':'),allow_nan=False)
def key(arm,seed):
 return str(seed)+('' if arm=='base' else '-'+arm)
def good(q):
 return isfinite(abs(q))
def screen(q0,q,p,prev,rivals):
 # All terms are known at release. q0 and q are receiver, p is release ball.
 assert all(good(x) for x in (q0,q,p))
 assert len(set(rivals))==len(rivals)
 valid=[(abs(x-q),i) for i,x in rivals.items() if good(x)]
 if not valid:return dict(n=0,d=None,closing=None,lane=None)
 d,i=min(valid)
 closing=None
 if i in prev and good(prev[i]):closing=(abs(prev[i]-q0)-d)/.4
 L=abs(q-p)
 blocked=None
 if L>4:
  u=(q-p)/L
  blocked=False
  for _,idx in valid:
   z=rivals[idx]-p
   r=dot(z,u)
   if 2<=r<=L-2 and abs(z-u*r)<=2:blocked=True
 return dict(n=len(valid),d=d,closing=closing,lane=blocked)
def describe(begin,end,probes,landing,releaseTime,arrival,ok,tracked,older,prev,rivals,**extra):
 q0,q,start,late=probes
 a=measure(begin,end,q0,q,start,late)
 addrow(a,begin,end,landing,q,arrival,releaseTime,ok)
 result=screen(q0,q,tracked[0],prev,rivals)
 d=tracked[1]-tracked[0]
 assert good(d) and abs(d)>1e-5
 result.update(track=dot(landing-q,d/abs(d)),early=dot(landing-older,(end-begin)/abs(end-begin)) if good(older) else None)
 a.update(**extra,**result)
 return a
def selected(rows):
 return [a for a in rows if 8<=a['length']<=16 and 6<=a['speed']<=14 and a['complete']]
def report(rows):
 ok=selected(rows)
 checks=analyze(rows)['both']
 assert len(ok)==checks['n']
 assert sum(a['strain']<=-1 for a in ok)==checks['strain']['behind']
 return ok
def control():
 # Pure changes in perspective cannot change the distance and approach rate.
 p=0j;q=10j+0.;prev={1:14j,2:3+4j,3:3+10j};now={1:11j,2:.5+4j,3:3+10j}
 def test(T):
  apply=lambda v:{k:T(z) for k,z in reversed(list(v.items()))}
  return screen(T(q-.5j),T(q),T(p),apply(prev),apply(now))
 v=screen(q-.5j,q,p,prev,now)
 assert v==dict(n=3,d=1,closing=8.75,lane=True)
 for T in [lambda z:-z,lambda z:z.conjugate(),lambda z:z+30-40j,lambda z:z*1j]:assert test(T)==v
 assert screen(q-.5j,q,p,{},now)['closing']==None
 assert screen(q-.5j,q,p,prev,{**now,1:complex('nan')})['n']==2
 assert screen(q-.5j,q,p,prev,{1:11j,2:1.9j,3:9j})['lane']==False
 assert screen(q-.5j,q,p,prev,{1:11j,2:2+4j,3:9j})['lane']==True
 r=describe(0j,10j,(12j,11j,10j,10j),10j,0,1,True,(0j,10j),11.5j,prev,now)
 assert r['strain']==-1 and r['early']==-1.5 and r['inward']==-2.5 and r['track']==-1
 assert len(report([r]))==1 and len(report([{**r,'complete':False}]))==0
 print("distance and projection controls OK")
if __name__=='__main__':control()
