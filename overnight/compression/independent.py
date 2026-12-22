"""Use a separate scalar rational oracle and 3-vector mechanics. No game imports or solver helpers."""
from fractions import Fraction as F
from pathlib import Path
import math,json
O=Path(__file__).parent
rd=lambda p:json.loads((O/(p+'.json')).read_text())['rows']
old,new,failed=map(rd,['stock','final-fixed','r1'])
m,M,r=F(43,100),F(5,2),F(11,100)
I=2*m*r*r/3
C=m*M/(m+M)
tol=2e-7
def near(x,y,t=tol):
 assert abs(x-float(y))<=t,(x,float(y))
def xyz(q):return tuple(q[k]for k in 'xyz')
def dot(x,y):return sum(a*b for a,b in zip(x,y))
def add(x,y,k=1):return tuple(a+k*b for a,b in zip(x,y))
def cross(x,y):return tuple(x[(j+1)%3]*y[(j+2)%3]-x[(j+2)%3]*y[(j+1)%3]for j in range(3))
def energy(x,v):return float(x)*dot(v,v)/2
def geom(v):return math.sqrt(dot(v,v))
def calc(row):
 q,s=row['input'],row['b']
 v,u=xyz(q['velocity']),xyz(s['velocity'])
 a,b=xyz(q['spin']),xyz(s['spin'])
 P=[float(m)*(t-z)for z,t in zip(v,u)]
 L=[float(I)*(t-z)for z,t in zip(a,b)]
 ball=energy(m,u)-energy(m,v)+energy(I,b)-energy(I,a)
 feet=nw=tw=projection=cone=closing=0
 detail=[]
 for h in row['loads']:
  J,n,F0=map(xyz,[h['J'],h['normal'],h['foot']])
  R=tuple(-float(r)*t for t in n)
  F1=F0 if h['wall'] else add(F0,J,-1/float(M))
  Fimp=tuple(-j for j in J) if h['wall'] else tuple(float(M)*(k-z) for z,k in zip(F0,F1))
  P=add(P,Fimp)
  L=add(L,cross(R,Fimp))
  feet+=energy(M,F1)-energy(M,F0)
  N=dot(n,J)
  T=add(J,n,-N)
  before=add(add(v,cross(a,R)),F0,-1)
  after=add(add(u,cross(b,R)),F1,-1)
  V=dot(after,n)
  slip=add(after,n,-V)
  mu=.24 if h['wall'] else .45 if h['strike'] else .08
  cone=max(cone,geom(T)-mu*N,-N)
  # The minimum of T . slip on the final disk is -mu N |slip|.
  projection=max(projection,dot(T,slip)+mu*N*geom(slip))
  closing=max(closing,-V)
  mean=tuple(.5*(p+q)for p,q in zip(before,after))
  nw+=N*dot(n,mean)
  tw+=dot(T,mean)
  detail.append({'N':N,'T':T,'opposite':Fimp,'footFinal':F1,'slip':slip,'finalSeparation':V})
 total=feet+ball
 return {'momentumResidual':geom(P),'angularResidual':geom(L),'workResidual':abs(total-nw-tw),
  'cone':cone,'closing':closing,'slipPowerAboveMinimum':projection,'gain':max(0,total),
  'ball':ball,'feet':feet,'delta':total,'normalWork':nw,'tangentWork':tw,'details':detail}
checks={k:calc(row)for k,row in new.items()}
fields=list(next(iter(checks.values())))[:7]
maxima={k:max(c[k] for c in checks.values())for k in fields}
assert max(maxima.values())<1e-7
for key,speed,restitution,mu in [('passive',10,31,8),('powered',10,65,45),('mixed',10,48,8),('sliding',80,31,8),('limited',12,31,8),('rolled',10,31,8)]:
 row=new[key]
 N=M*10*(1+F(restitution,100));T=-min(M*m*speed/(m+2*M),N*F(mu,100))
 y=speed+2*T/m
 near(row['b']['velocity']['y'],y)
 near(row['b']['velocity']['x'],0)
 near(row['b']['spin']['x'],-speed/r if key=='rolled' else 0)
 near(row['b']['spin']['z'],0)
 for d,sign in zip(checks[key]['details'],[1,-1]):
  near(d['N'],N);near(d['T'][1],T)
  near(d['footFinal'][0],-sign*F(restitution,10));near(d['footFinal'][1],-T/M)
  near(d['opposite'][0],-sign*N);near(d['opposite'][1],-T)
 if key in ('passive','powered'):
  assert old[key]['b']['velocity']['y']<0 and calc(old[key])['delta']<0
  near(old[key]['b']['velocity']['y'],speed+2*T*(1+F(restitution,100))/m)
  assert calc(old[key])['slipPowerAboveMinimum']>.05
J=C*3*F(165,100)
for key in ('solo','tangent','receding','spin'):
 near(new[key]['b']['velocity']['x'],J/m)
 near(new[key]['loads'][0]['J']['x'],J)
 if key!='solo':near(geom(xyz(new[key]['loads'][1]['J'])),0)
for key in ('tangent','receding'):near(old[key]['b']['velocity']['x'],3*C*F(131,100)/m)
late=C*(J/m-F(38,10))
near(new['late']['loads'][1]['J']['x'],-late)
near(new['late']['b']['velocity']['x'],(J-late)/m)
U=M*3/(m+2*M)
left,right=M*(3-U),M*U
e=(F(65,100)*left+F(31,100)*right)/(left+right)
near(new['opposed']['b']['velocity']['x'],(1+e)*U)
near(new['opposed']['loads'][0]['J']['x'],(1+e)*left)
near(new['opposed']['loads'][1]['J']['x'],-(1+e)*right)
near(new['rigid']['b']['velocity']['x'],0)
near(new['rigid']['loads'][0]['J']['x'],3*M)
near(new['rigid']['loads'][1]['J']['x'],-3*M)
for q in new['negative']['loads']+new['unloaded']['loads']:near(geom(xyz(q['J'])),0)
for q in new['tiny']['loads']:near(q['Jn'],1e-10*M*F(131,100),1e-16)
assert calc(failed['incoming'])['gain']>8.69 and calc(new['incoming'])['gain']==0
report={'n':len(checks),'maxima':maxima,'commonSpeed':float(10*m/(m+2*M)),'commonTransverseImpulse':float(-10*m*M/(m+2*M)),
 'singleStrike':float(J/m),'singleImpulse':float(J),'lateCatch':float(late),'loadedMixed':float(U*(1+e)),
 'diagnosticOld':{key:calc(old[key])for key in ['passive','powered','tangent','receding']},
 'failedNormalTarget':calc(failed['incoming']),'new':checks}
print(json.dumps(report,indent=2))
