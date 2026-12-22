"""A release geometry, without reading recipient, end position or success."""
import csv, json, math, hashlib, os
from pathlib import Path
D=Path(os.environ['D'])
R=D/'receipts'
ref=json.loads((R/'arrival-input.json').read_text())['1']
hashes=json.loads((R/'arrival-tracked1.json').read_text())['sha256']
events=R/'arrival-events-1.csv'
def check(file, meta, expected):
 h=hashlib.sha256()
 obj=hashlib.sha1(('blob %d\0'%file.stat().st_size).encode())
 with file.open('rb') as f:
  for part in iter(lambda:f.read(131072),b''):h.update(part);obj.update(part)
 assert obj.hexdigest()==meta['sha'] and h.hexdigest()==expected
check(events,ref,hashes['events'])
dead=set()
with events.open() as f:
 for e in csv.DictReader(f):
  n=int(e['Start Frame']);side=e['Team']
  if e['Type']=='SET PIECE':dead.add((side,n))
  if n>10 and e['Type']=='PASS' and not e['Subtype'] and (side,n) not in dead:break
 else:raise ValueError('No ordinary pass')
file=Path('/tmp/fmreview/real')/('met_1_'+side+'.csv')
check(file,ref[side],hashes[side])
with file.open() as f:
 r=csv.reader(f); next(r);next(r);header=next(r)
 rows={}
 for line in r:
  tick=int(line[1])
  if tick in (n-10,n,n+3):rows[tick]=line
  if tick>=n+3:break
def xy(t,k):
 a=rows[t]
 return (float(a[k])*105,float(a[k+1])*68)
def sub(a,b):return a[0]-b[0],a[1]-b[1]
def norm(a):
 d=math.hypot(*a)
 assert d>1e-6
 return a[0]/d,a[1]/d
def dot(a,b):return a[0]*b[0]+a[1]*b[1]
b=xy(n,-2)
u=norm(sub(xy(n+3,-2),b))
# Pick the closest teammate to a nominal 0.75 s lead in the initial direction.
# No end point, future player coordinate, foot, or received pass is required.
candidates=[]
for k,label in enumerate(header):
 if not label.startswith('Player') or label.replace(' ','')==e['From'].replace(' ',''):continue
 p=xy(n,k);old=xy(n-10,k)
 if all(map(math.isfinite,p+old)) and math.dist(old,p)>.05:
  candidates.append((math.dist(sub(p,b),(6.75*u[0],6.75*u[1])),k))
_,k=min(candidates)
d=sub(b,xy(n,k));a=norm(sub(xy(n,k),xy(n-10,k)));right=(-a[1],a[0])
vx,vy=dot(u,a),dot(u,right)
assert abs(math.hypot(vx,vy)-1)<1e-12
print(json.dumps(dict(game=1,ref=ref['ref'],releaseFrame=n,team=side,samples=[n-10,n,n+3],eligible=len(candidates),
 eventSha256=hashes['events'],trackingSha256=hashes[side],ballInRunAxes=[dot(d,a),dot(d,right)],
 unitDirection=[vx,vy],lab=dict(pace=2.8,speed=9,phase=.15,delay=2)),indent=2))
