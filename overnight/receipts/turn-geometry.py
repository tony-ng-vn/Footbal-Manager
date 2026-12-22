"""Geometry of unloaded contact, SI units. Feed a complex ball position in exit coordinates."""
import cmath,math,random
from math import cos, sin, pi, sqrt, acos, isfinite
R=.4
S=.21
C=.2
A=.6
def unit(x):return complex(cos(x),sin(x))
def wrap(x):return math.remainder(x,2*pi)
def arc(z,centre,radius,mid,width):
 # Closest point of an arc to z. The endpoints are included.
 diff=wrap(cmath.phase(z-centre)-mid)
 return centre+radius*unit(mid+max(-width,min(width,diff)))
def polar(f,n):return unit(f)*(R+S*unit(n))
def restricted(z):
 # Interior optimum with zero residual: invert the radial coordinate first.
 value=(abs(z)**2-R**2-S**2)/(2*R*S)
 heading=cmath.phase(z)
 if cos(A)<=value<=1:
  a=acos(value)
  for y in (a,-a):
   if abs(wrap(heading-cmath.phase(polar(0,y))))<=C:return 0.
 # Any remaining minimum lies on an angular bound or the singular arc at n=0.
 best=10+abs(z)
 for f in (-C,C):
  best=min(best,abs(z-arc(z,R*unit(f),S,f,A)))
 for n in (-A,0,A):
  p=polar(0,n)
  best=min(best,abs(z-arc(z,0,abs(p),cmath.phase(p),C)))
 return best
def swivel(z):
 # Hold the orientation limit and the arm lengths. Let only the normal pivot freely.
 dmin=abs(z-arc(z,0,R,0,C))
 dmax=abs(z-arc(-z,0,R,0,C))
 return max(dmin-S,S-dmax,0)
def turnwhole(z):
 # Unbound the requested heading only. The normal still has to be inside A.
 return max(abs(z)-R-S,abs(polar(0,A))-abs(z),0.)
def radial(z):
 return max(abs(z)-R-S,R-S-abs(z),0.)
def test():
 r=random.Random(485301)
 allz=[0j,complex(.61),complex(.19),complex(-.61)]
 allz+=[polar(f,a) for f in (-C,.03,0,C) for a in (-A,-.321,0,.27,A)]
 allz+=[unit(r.uniform(-pi,pi))*r.uniform(.01,2.25) for _ in range(75)]
 allz+=[unit(r.uniform(-.75,.75))*r.uniform(.54,.68) for _ in range(45)]
 # Separately sample the exact best normal for 2401 headings. Upper bound by arc length.
 N=2400
 ci=[(-C+2*C*i/N,unit(-C+2*C*i/N)) for i in range(N+1)]
 high=0
 for z in allz:
  err=restricted(z);g=swivel(z)
  assert abs(err-restricted(z.conjugate()))<1e-12
  assert abs(g-swivel(z.conjugate()))<1e-12
  assert radial(z)-1e-12<=min(g,turnwhole(z))<=max(g,turnwhole(z))<=err+1e-12
  dist=far=100
  for f,c in ci:
   x=z*c.conjugate()-R
   normal=cmath.phase(x)
   e=min(abs(x-S*unit(-A)),abs(x-S*unit(A))) if abs(normal)>A else abs(abs(x)-S)
   dist=min(dist,e);far=min(far,abs(abs(x)-S))
  assert -1e-12<dist-err<=(R+S)*C/N+1e-12
  assert -1e-12<far-g<=R*C/N+1e-12
  high=max(high,dist-err,far-g)
 for _ in range(5000):
  z=polar(r.uniform(-C,C),r.uniform(-A,A))
  assert restricted(z)<1e-11
 print('analytical boundaries, 5000 exact contacts, mirror and dense checks',len(allz),'points; largest sampled minus exact',high)
if __name__=='__main__':test()
