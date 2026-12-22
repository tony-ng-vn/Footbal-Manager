"""Confirm a strict edge crossing is distinguished from resting and coplanar pairs."""
import sys, os
from pathlib import Path
from fractions import Fraction as F
sys.path.insert(0,str(Path(os.environ['T']).resolve()))
from proof import intersection, classify
def sample(z):
    return [dict(face=0,indices=[0,1,2],points=[[.2,.2,z],[.3,.2,z+.125],[.2,.4,z+.125]]),
            dict(face=1,indices=[3,4,5],points=[[0,0,0],[1,0,0],[0,1,0]])]
w=dict(left=sample(-.5),right=sample(.5))
assert intersection(w,F(0)) is None and intersection(w,F(1)) is None
assert intersection(w,F(3,8)) is None and intersection(w,F(1,2)) is None
a=intersection(w,F(7,16))
assert a and a['edgeSide']==0 and a['fraction']==.5 and min(a['bary'])>.1
other=dict(left=sample(1/2**23),right=sample(.5))
assert intersection(other,F(0)) is None
coplanar=sample(0)
for p in coplanar[0]['points']:p[2]=0
assert intersection(dict(left=coplanar,right=coplanar),F(0)) is None
assert classify(dict(strict=dict(outcome='miss',time=3)))['result']=='pair-clear'
assert classify(dict(strict=dict(risk=dict(join=True,ids=['a','b'],**{'from':1,'to':1}))))['result']=='unresolved'
print('Proper interior crossing, clear endpoints, tangencies, close miss, coplanar and unresolved checks passed.')
