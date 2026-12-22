"""Distinguish clamping, exact placement and unchanged negative-depth behavior."""
import math,runpy,json,sys,subprocess as sp
from fractions import Fraction as Q
from collections import Counter
from pathlib import Path
D=Path(__file__).resolve().parent
lib=runpy.run_path(str(D/'line-evidence.py'))
ideal=lib['ideal'];sha=lib['sha']
cases={}
def add(r,label):
    if not max(0,r['forward'])<=r['line']<=r['half']:return
    k=json.dumps(r,sort_keys=True)
    if k not in cases:cases[k]=(r,label)
def emit(d,F,m,f,b,a,l,kind):
    add(dict(line=l,planLine=b,half=52.5,depth=d,front=F,adjustment=a,slide=m,forward=f),kind)
def shift(z):
    return (math.nextafter(z,-math.inf),z,math.nextafter(z,math.inf))
def control():
   for b in [1.0,.4,3.,3.6]:
    for f in [-2.3,-.36,-41e-9,0,41e-9,1.383,2.,4.8]:
     for kind,d,front,m,a in (
       ('front',.39,.39,.7,0), ('tie',.35,.35,.7,0), ('shallow',.125,.4,.7,0),
       ('drop',.16,.35,.54,-1.),('wide',.3,.38,.7,0),('flat',0.,0.,.54,0),
       ('rear',-.02,-.02,.54,0),('rear-wide',-.04,-.04,.7,0)):
       for centre in [0,2,7,8,f*m+b+1,f*m+b+1+min(0,d)*52.5+a,1+b+f*m+d*52.5+a]:
        for l in shift(centre):emit(d,front,m,f,b,a,l,kind)
   for b in [1.,.4,3.]:
    for f in [0.,-.56,.35,2.31]:
     for d in [.24,0.,-.02]:
      for slot in [.18,.31,-.17]:
       for backs in ([slot]*3,[slot,slot+.12,slot-.12],[slot-.05,slot-.10],[slot+.025,slot+.015]):
        for release,weight in [(.91,.24),(0.,1.),(.22,.8),(.9999,.75)]:
         off=dict(backs=backs,slot=slot,release=release,weight=weight)
         avg=sum(map(Q,backs))/len(backs)
         repair=float((1-Q(release))*Q(weight)*Q(52.5)*(avg-Q(slot)))
         base=f*.54+b+1
         for center in [base,base+repair+min(0,d)*52.5,base+d*52.5+repair,9.]:
          for l in shift(center):emit(d,max(d,.28) if d>0 else d,.54,f,b,off,l,'invert' if d>=0 else 'rear-invert')
   emit(.39,.39,.7,-41e-9,.4,0,8,'public')
   emit(.4,.4,.7,0.,1.,0,2-2**-52,'genuine')
control()
xs,labels=zip(*cases.values())
payload=json.dumps(xs,separators=(',',':')).encode()
raw=sp.check_output(['node','--single-threaded',str(D/'line-truth.mjs')],input=payload,cwd=Path(sys.argv[1]))
rows=json.loads(raw);assert len(rows)==len(xs)
comps=['stock','lean-limit','lean-origin','candidate']
groups={k:Counter() for k in sorted(set(labels))}
examples={}
for r,k,answers in zip(xs,labels,rows):
 g=groups[k]
 g['total']+=1
 ret=ideal(r)
 g['equal' if ret==0 else 'past' if ret>0 else 'below']+=1
 for name,y in zip(comps,answers):
    if y!=(ret>0):
        g[name]+=1
        desc=k+'-'+name+('-false' if y else '-miss')
        if desc not in examples:examples[desc]=dict(input=r,ideal=str(ret),answers=answers)
 if r['depth']<0:assert answers[0]==answers[-1]
pos=sum((c for n,c in groups.items() if not n.startswith('rear')),Counter())
neg=sum((c for n,c in groups.items() if n.startswith('rear')),Counter())
print('earlier and newer:',pos)
print('negative control:',neg)
text=json.dumps(dict(axes=comps,summary=dict(covered=pos,unchanged=neg),groups=groups,
 first=examples,requests=sha(payload),result=sha(raw),files={s:sha((D/s).read_bytes()) for s in ['line-truth.mjs','line-truth.py','line-evidence.py']}),indent=1)+'\n'
name=D/'line-truth.json'
if not name.exists():
 with name.open('x') as out:out.write(text)
else:assert name.read_text()==text
assert not pos['candidate']
