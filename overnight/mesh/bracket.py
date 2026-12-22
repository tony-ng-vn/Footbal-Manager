"""Proof of a proper intersection for two linearly swept triangles."""
import json
from fractions import Fraction as F
from exact import sub,point,cross,dot,M
def test(geometry,t):
    def sample(a,b):
        return tuple(x+(y-x)*t for x,y in zip(point(a),point(b),strict=True))
    pair=[[sample(l,r) for l,r in zip(a,b,strict=True)] for a,b in zip(geometry['l'],geometry['r'],strict=True)]
    for idx in range(2):
        a,b,c=pair[1-idx]
        n=cross(sub(b,a),sub(c,a))
        for j in range(3):
            p,q=pair[idx][j],pair[idx][(j+1)%3]
            sp,sq=[dot(n,sub(x,a)) for x in [p,q]]
            if sp*sq>=0:continue
            weight=sp/(sp-sq)
            x=tuple(u+weight*(v-u) for u,v in zip(p,q,strict=True))
            bary=[dot(n,cross(sub(u,x),sub(v,x)))/dot(n,n) for u,v in [(b,c),(c,a),(a,b)]]
            if min(bary)<=0:continue
            assert sum(bary)==1 and all(sum(bary[i]*pair[1-idx][i][m] for i in range(3))==x[m] for m in range(3))
            return dict(player=idx,edge=j,edgeWeight=float(weight),bary=list(map(float,bary)),signs=[float(sp),float(sq)],point=list(map(float,x)))
def bracket(item,k):
    start=F(item['lo']); end=F(item['hi'])
    risk=item['trial']
    for j in [0,1,2,4,8,16,32,64,128,256,512,1024]:
        t=F(risk['hi'])+F(j,2**15)
        if t>1:break
        hit=test(item['poses'],t)
        if hit:
            upper=(F(k)+start+t*(end-start))/120
            lower=(F(k)+start+F(risk['lo'])*(end-start))/120
            return dict(parts=item['parts'],faces=risk['witness']['faces'],k=k,fromSec=float(lower),toSec=float(upper),
                widthUs=float(1000000*(upper-lower)),localFraction=float(t),hit=hit)
if __name__=='__main__':
    d=json.loads((M/'localize.json').read_text())
    claims=[bracket(r,d['k']) if r.get('poses') else None for r in d['rows']]
    for a in claims:print(a and [a['parts'],a['faces'],a['fromSec'],a['toSec'],a['widthUs']])
    out=(M/'brackets.json')
    b=(json.dumps(claims,indent=2)+'\n').encode()
    if out.exists():assert out.read_bytes()==b
    else:out.write_bytes(b)
