"""Friction-free limiting case. No fitting, no match code and no prescription for a complete frictional solve."""
from pathlib import Path
import numpy as np
import json,itertools,math
D=Path(__file__).resolve().parent
ez=np.eye(3)[-1]
def run(n,v,u,m,M,e):
    # Sphere translating with velocity v has zero downward speed when a moving shoe reaches it.
    assert v[2]==0
    rel=n@(v-u)
    compressed=min(n[2],0.)
    a=max(0.,-rel*(1+e))/(1/M+(1-compressed**2)/m)
    b=-a*compressed
    expected=np.r_[v+(a*n+b*ez)/m,u-a*n/M]
    # Separately impose momentum on both bodies plus the equality constraints
    # for every subset, and keep only solutions satisfying all inequalities.
    H=np.diag([m]*3+[M]*3);pre=np.r_[v,u]
    C=np.asarray([np.r_[n,-n],np.r_[ez,0.,0.,0.]])
    target=np.array([-e*min(0.,rel),0.])
    matched=0;error=0.
    for mask in ([],[0],[1],[0,1]):
        active=C[mask,:]
        K=np.block([[H,-active.T],[active,np.zeros((len(mask),len(mask)))]])
        result=np.linalg.solve(K,np.r_[H@pre,target[mask]])
        impulse=np.zeros(2);impulse[mask]=result[6:]
        sep=C@result[:6]
        if np.min(impulse)<-1e-11 or np.min(sep-target)<-1e-10:continue
        matched+=1
        error=max(error,np.max(abs(result[:6]-expected)),np.max(abs(impulse-[a,b])))
    assert matched>0 and error<1e-9,(n,v,u,e,error)
    power=.5*(expected@H@expected-pre@H@pre)
    exact=.5*a*rel*(1-e)
    residual=abs(power-exact)
    assert residual<1e-8 and power<=1e-8
    assert np.min(C@expected-target)>-1e-9
    assert abs(b*(ez@expected[:3]))<1e-9
    return dict(nz=float(n[2]),closing=float(-rel),j_foot=float(a),j_pitch=float(b),
        ball=list(expected[:3]),shoe=list(expected[3:]),work=float(power),residual=float(residual),error=float(error),
        no_recoil=float(n@(expected[:3]-u)),free=float(n@(expected[:3]-expected[3:])))
count=0;worst=0.;largest=0.;forced=0
for z,mass,e,approach in itertools.product((-1.,-.999,-.86,-.5,0.,.45,1.),(.25,2.5,8.),(0.,.31,.65,1.),(-2.,0.,1.,9.)):
    n=np.array([math.sqrt(1-z*z),0.,z])
    v=np.array([-3.,2.,0.]);u=v+n*approach+np.array([0.,3.,0.])
    ref=run(n,v,u,.43,mass,e)
    for R,S,F in [(np.eye(3),1.,1.),(np.diag([-1.,1.,1.]),1.,1.),(np.array([[0.,-1.,0.],[1.,0.,0.],[0.,0.,1.]]),1.,1.),(np.eye(3),.1,.01)]:
        q=run(R@n,S*R@v,S*R@u,F*.43,F*mass,e)
        for k in ('ball','shoe'):assert np.max(abs(q[k]/np.asarray(S)-R@ref[k]))<1e-9
        for k in ('j_foot','j_pitch'):assert abs(q[k]/(S*F)-ref[k])<1e-9
        worst=max(worst,q['error']);largest=max(largest,q['residual']);count+=1
        if q['no_recoil'] < -1e-8:forced+=1
cases=[]
vec=lambda d:np.asarray([float(d[c]) for c in 'xyz'])
for row in json.loads((D/'floor-probe.json').read_text())['rows']:
    c=row['c']
    if c['incident']['position']['z'] or c['incident']['velocity']['z']:continue
    p=vec(c['incident']['position'])+.11*ez-np.asarray(row['pos'])
    n=p/np.linalg.norm(p)
    q=run(n,vec(c['incident']['velocity']),vec(c['velocity']),.43,2.5,.65)
    cases.append(dict(id=row['id'],**q))
    if row['id'][2] in ('near','9867857',9867857) and row['id'][-1]=='Left':
        print(row['id'],[round(q[k],4) for k in ('closing','j_foot','j_pitch','no_recoil','free','work')])
out=dict(cases=cases,equations=count,worst=worst,energy=largest,negative_if_prescribed=forced)
with (D/'floor-reference.json').open('x') as f:json.dump(out,f,indent=2)
print('checked',count,'invariants',worst,'energy',largest,'prescribed inward',forced,'source cases',len(cases))
