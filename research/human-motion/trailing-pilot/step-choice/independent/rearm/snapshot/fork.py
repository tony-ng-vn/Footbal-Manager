"""Hindsight branch at the known second impulse, never executable policy logic."""
import hashlib
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from probe import Choice, Recovery, body, mj, model, np, push, upright, verify

verify((HERE.parent/'probe.py').read_bytes(), '4e31e92d13d9f997fd4aaf23cc15fc06b295b748033be4936065ca8edcf9d16d')
plan = (HERE/'plan.txt').read_bytes()
verify(plan, 'bc2c25f139be8f739beea944bf758e333edb7503e3a5093eb65a57f29ba239e1')
grid = plan.decode().split('onset delay follow\n')[1].split('\n\n')[0].splitlines()
kind = mj.mjtState.mjSTATE_INTEGRATION
alerts = []


def state(m,a):
    x = np.empty(mj.mj_stateSize(m,kind))
    mj.mj_getState(m,a,x,kind)
    assert np.isfinite(x).all() and np.isfinite(a.qacc).all()
    assert not alerts and not a.warning.number.any()
    return x


def restore(m,x):
    a = mj.MjData(m)
    mj.mj_setState(m,a,x,kind)
    assert state(m,a).tobytes() == x.tobytes()
    return a


def observe(m,x,sign):
    a = restore(m,x)
    mj.mj_forward(m,a)
    mj.mj_subtreeVel(m,a)
    root = m.body('pelvis').id
    vx,vy = a.subtree_linvel[root,:2]
    mid = np.mean([a.body(s+'_foot').xpos[1] for s in ('left','right')])
    offset = a.subtree_com[root,1]-mid
    state(m,a)
    return vx,vy,offset


def run(m,row,sign,arm,snapshot=None):
    name,y,back,ms,delay,follow = row.split()
    pre,k = int(ms)//2,int(delay)//2
    a = body.reset(m) if snapshot is None else restore(m,snapshot)
    r = Recovery(m)
    c = Choice(m)
    control = dict(R=r.control,C=c.control,S=body.control,F=r.control)[arm]
    floor = m.geom('ground').id
    soles = {m.geom(s+'_sole').id for s in ('left','right')}
    w = np.empty(6)
    h = hashlib.sha256()
    stable = True
    slip = []
    requested = None
    delivered = False
    for i in range(-pre if snapshot is None else k,4001):
        if i == 0:
            push(m,a,sign*float(y),float(back))
        if i == k:
            assert a.qpos[2] >= .65
            saved = state(m,a)
            if arm == 'C':
                assert c.route == 'V' and c.r.start < a.time
            if arm == 'R':
                assert r.start is not None and r.start < a.time
            vx,vy,offset = observe(m,saved,sign)
            push(m,a,sign*float(follow),0.)
            after = state(m,a)
            mj.mj_subtreeVel(m,a)
            dv = a.subtree_linvel[r.root,:2] - (vx,vy)
            assert np.allclose(dv,[0,sign*float(follow)/75],rtol=0,atol=1e-10)
            delivered = True
        mj.mj_step1(m,a)
        x = state(m,a)
        assert abs(a.time-(i+pre)*.002) < 1e-9
        if i >= k:
            h.update(x)
        if a.qpos[2] < .65:
            assert i > k
            break
        if i >= 3750:
            stable &= upright(a)
        if i == 4000:
            break
        control(m,a)
        if arm == 'F' and requested is None and r.start is not None:
            assert r.start == a.time
            requested = 2*(i-k)
        mj.mj_step2(m,a)
        x = state(m,a)
        assert abs(a.time-(i+pre+1)*.002) < 1e-9
        assert np.max(abs(a.actuator_force)/m.actuator_ctrlrange[:,1]) <= 1
        if i >= k:
            h.update(a.ctrl)
            h.update(x)
        load = cost = 0.
        for j,b in enumerate(a.contact):
            g,t = b.geom
            if t == floor:
                g,t = t,g
            p = b.efc_address
            if g != floor or t not in soles or p < 0:
                continue
            assert b.dim >= 3 and abs(b.friction[0]-.55) < 1e-9
            mj.mj_contactForce(m,a,j,w)
            assert np.isfinite(w).all()
            f = max(0.,w[0])
            load += f
            cost += f*math.hypot(a.efc_vel[p+1],a.efc_vel[p+2])
        assert math.isfinite(load) and math.isfinite(cost)
        if i >= 0:
            slip.append(cost/load if load else 0.)
    assert delivered and not alerts
    score = 'F' if a.qpos[2] < .65 else 'S' if stable else 'M'
    posture = [round(v*1000) for v in (sign*offset,sign*vy,vx)]
    return (score,2*i,h.digest()),saved,after,np.array(slip),posture,requested


def distance(z):
    return round(2000*z.sum())


def case(row,sign):
    m = model('O',.55)
    r,c = [run(m,row,sign,arm) for arm in 'RC']
    s,f = [run(m,row,sign,arm,c[1]) for arm in 'SF']
    k = int(row.split()[4])//2
    for j in (1,2):
        assert s[j].tobytes() == c[j].tobytes() == f[j].tobytes()
    assert c[0] == s[0] and np.array_equal(c[3][k:],s[3])
    assert c[4] == s[4] == f[4]
    n = min(len(s[3]),len(f[3]))
    out = [row.split()[0]+('+' if sign>0 else '-'),''.join(v[0][0] for v in (r,s,f))]
    out += [v[0][1] for v in (r,s,f)]
    out += ['-' if f[5] is None else f[5],distance(r[3]),distance(c[3])]
    out += [distance(z) for z in (r[3][k:],s[3],f[3],s[3][:n],f[3][:n])]
    out += [*r[4],*c[4],hashlib.sha256(c[1]).hexdigest()[:16]]
    return ' '.join(map(str,out)),[v[0][2] for v in (r,c,s,f)]


if __name__ == '__main__':
    mj.set_mju_user_warning(alerts.append)
    try:
        jobs = [(row,d) for row in grid for d in (1,-1)]
        assert len(jobs) == 16
        runs = [case(*job) for job in jobs]
        for i in (0,13):
            assert runs[i] == case(*jobs[i])
        assert not alerts
        for line,_ in runs:
            print(line)
    finally:
        mj.set_mju_user_warning(None)
