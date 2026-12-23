"""Verify the claimed proper edge through triangle with exact rational arithmetic."""
from fractions import Fraction
from pathlib import Path
import sys, json
M=Path(__file__).resolve().parent
point=lambda p:tuple(Fraction(x) for x in p)
def sub(a,b):return tuple(x-y for x,y in zip(a,b,strict=True))
def cross(a,b):return tuple(a[i-2]*b[i-1]-a[i-1]*b[i-2] for i in range(3))
def dot(a,b):return sum(x*y for x,y in zip(a,b,strict=True))
def verify(w):
    p,q=map(point,w['segment'])
    a,b,c=map(point,w['triangle'])
    n=cross(sub(b,a),sub(c,a))
    sp,sq=[dot(n,sub(x,a)) for x in [p,q]]
    assert sp*sq<0
    t=sp/(sp-sq)
    x=tuple(u+t*(v-u) for u,v in zip(p,q))
    denom=dot(n,n)
    bary=[dot(n,cross(sub(u,x),sub(v,x)))/denom for u,v in [(b,c),(c,a),(a,b)]]
    assert sum(bary)==1 and min(bary)>0 and 0<t<1
    assert all(sum(bary[i]*[a,b,c][i][j] for i in range(3))==x[j] for j in range(3))
    print('opposite signs',float(sp),float(sq),'segment',float(t),'barycentric',list(map(float,bary)),'point',list(map(float,x)))
if __name__=='__main__':
    r=json.loads((M/'crossing.json').read_text())
    if r.get('first'):verify(r['first']['hit'])
    else:print('No positive witness. No conclusion about continuous separation.')
