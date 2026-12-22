"""Check an instantaneous pitch collision and reclosure without the football engine."""
from pathlib import Path
import numpy as np
import json,hashlib,collections
D=Path(__file__).resolve().parent
M=.43; F=2.5; R=.11;H=.055; k=2/3
turfs={'dry':(.60,.55),'slick':(.63,.32),'slow':(.49,.68),'no grip':(.60,0.),'no bounce':(0.,.55),'vertical only':(0.,0.)}
inp=json.loads((D/'floor-probe.json').read_text())
for name,digest in inp['logs'].items():
    assert hashlib.sha256((D.parent/'timing/frozen'/(name+'.jsonl.gz')).read_bytes()).hexdigest()==digest
def V(d):return np.asarray([float(d[c]) for c in 'xyz'])
def isolate_ground(c,mode):
    v,w=V(c['outgoing']['velocity']),V(c['outgoing']['spin'])
    e,mu=turfs[mode]
    if c['outgoing']['position']['z']!=0 or v[2]>=0:return v,w
    up=-e*v[2]
    if up<.45:up=0.
    slip=v[:2]-R*np.array((w[1],-w[0]))
    size=np.linalg.norm(slip)
    if size:
        impulse=-slip*min(k/(1+k),mu*(up-v[2])/size)
        v[:2]+=impulse
        w[:2]+=np.array([impulse[1],-impulse[0]])/(k*R)
    v[2]=up
    return v,w
def r0(r):
    c=r['c']; n=V(c['normal']);B=np.asarray(r['pos']);bottom=np.array([0.,0.,R])
    p=V(c['incident']['position'])+bottom
    q=V(c['velocity'])
    v0=V(c['incident']['velocity']);v1=V(c['outgoing']['velocity'])
    recoil=q-M/F*(v1-v0)
    first=np.linalg.norm(p-B)-R-H
    assert abs(first-c['gap'])<1e-9
    used=n
    n=(p-B)/np.linalg.norm(p-B)
    # "hit" uses a chord normal but the game advances to that fraction with drag.
    # Test the actual separating velocity and the normal the solver was given.
    normal_error=np.linalg.norm(used-n)
    vs={s:float(n@(isolate_ground(c,s)[0]-q)) for s in turfs}
    v,w=isolate_ground(c,r['surface'])
    post=float(n@(v-q)); free=float(n@(v-recoil))
    inst=r['series'][0]['a']
    verr=np.linalg.norm(V(inst['velocity'])-v)
    werr=np.linalg.norm(V(inst['spin'])-w)
    near=[]
    for t in r['series']:
        h=t['h'];pc=V(t['a']['position'])+bottom
        gap=lambda fb: np.linalg.norm(pc-(B+h*fb))-R-H
        near.append({'us':h*1e6,'gap_mm':gap(q)*1e3,'free_mm':gap(recoil)*1e3,'derivative':(gap(q)-first)/h,'free_rate':(gap(recoil)-first)/h})
    d_err=max(abs(near[0]['derivative']-post), abs(near[0]['free_rate']-free))
    later=r['next']
    grounded=bool(c['outgoing']['position']['z']==0 and v1[2]<0)
    return dict(id=r['id'],time=c['time'],instant_floor=grounded,
        is_repeat=later is not None,reenter_ms=(later['time']-c['time'])*1e3 if later else None,
        same=bool(later and later['side']==c['side'] and later['part']==c['part']),
        init_mm=first*1e3,trigger_rate=float(n@(v0-q)),no_floor=float(n@(v1-q)),pre_z=float(v1[2]),
        actual=post,free=free, normal_error=normal_error,used_actual=float(used@(v-q)),
        used_free=float(used@(v-recoil)), speed=vs, v_error=verr,w_error=werr,derivative_error=d_err,
        end_mm=near[-1]['gap_mm'],end_free=near[-1]['free_mm'],trace=near)
rows=[r0(r) for r in inp['rows']]
def flags(r):return (r['instant_floor'],r['actual']<0,r['free']<0,r['end_mm']< -2,r['same'])
print('floor, forced-in, free-in, >2 mm, same-marker:',dict(collections.Counter(flags(r) for r in rows)))
for r in rows:
    if r['id'][-1]=='Left' and (r['actual']<0 or r['is_repeat'] or r['instant_floor']):
        print('/'.join(map(str,r['id'][2:])),*[round(r[s],5) for s in ['no_floor','actual','free','end_mm','end_free']],*[round(v,4) for v in r['speed'].values()])
errors={k:max(r[k] for r in rows) for k in ('v_error','w_error','derivative_error')}
print('errors',errors)
print('max normal error',max(x['normal_error'] for x in rows))
print('sign changed',sum((x[k]<0)!=(x['used_'+k]<0) for x in rows for k in ('actual','free')))
assert errors['v_error']<1e-6 and errors['w_error']<1e-6 and errors['derivative_error']<2e-6
assert min(r['no_floor'] for r in rows)>0 and max(r['trigger_rate'] for r in rows)<0
with (D/'floor-findings.json').open('x') as f:json.dump(dict(rows=rows,errors=errors),f,indent=2)
