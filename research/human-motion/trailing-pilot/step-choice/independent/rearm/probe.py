"""One chance to reconsider a veto. Run from the checkout root with -B."""
import hashlib
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from run import Choice, Recovery, body, cost, mj, model, np, push, verify

verify((HERE.parent/'run.py').read_bytes(), 'd3386ba5f19a491277ef5e674dc46ea0ccd27aeb51f46694ff780f48726e67bf')
plan = (HERE/'plan.txt').read_bytes()
verify(plan, '578dcac9cba5949a41b2513a7dbbd85838a1968f441b62941ee9a29c1ed5e329')
grid = plan.decode().split('onset delay follow\n')[1].split('\n\n')[0].splitlines()


def upright(a):
    tilt = a.body('chest').xmat[8]
    assert math.isfinite(tilt)
    return tilt >= math.cos(math.radians(8)) and a.qpos[2] >= .85 and np.linalg.norm(a.qvel[:3]) <= .20


class Reconsider:
    def __init__(self,m):
        self.first = Choice(m)
        self.second = None
        self.count = 0

    def control(self,m,a):
        if self.first.route == 'V' and self.second is None:
            if self.count == 250:
                self.second = Choice(m)
                self.second.history.extend(self.first.history)
            else:
                # A permanent veto no longer refreshes COM velocity.
                mj.mj_subtreeVel(m,a)
                x,y = a.subtree_linvel[self.first.r.root,:2]
                assert math.isfinite(x) and math.isfinite(y)
                self.first.history.append((abs(y),x))
        (self.second or self.first).control(m,a)

    def observe(self,balanced,forces):
        if self.first.route == 'V' and self.second is None:
            self.count = self.count+1 if balanced and min(forces) >= 20 else 0


def trial(m,mu,row,sign,arm,alerts):
    name,y,back,ms,delay,follow = row.split()
    pre = int(ms)//2
    a = body.reset(m)
    policy = dict(R=Recovery,C=Choice,A=Reconsider)[arm](m)
    first = policy.first if arm == 'A' else policy
    r = first if arm == 'R' else first.r
    floor = m.geom('ground').id
    soles = {m.geom(s+'_sole').id:j for j,s in enumerate(('left','right'))}
    w = np.empty(6)
    kind = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,kind))
    digest = hashlib.sha256()
    trace = []
    costs = np.empty((4000,3))
    stable = np.zeros(4001,dtype=bool)
    at = opened = again = None
    route = '-'
    peak = 0.
    hit = False

    def check(t):
        assert not alerts and not a.warning.number.any()
        assert abs(a.time-(t+pre)*.002) < 1e-9
        mj.mj_getState(m,a,state,kind)
        assert np.isfinite(state).all() and np.isfinite(a.qacc).all()
        digest.update(state)

    for i in range(-pre,4001):
        if i == 0 and float(y):
            push(m,a,sign*float(y),float(back))
        if int(delay) and 2*i == int(delay) and a.qpos[2] >= .65:
            push(m,a,sign*float(follow),0.)
            hit = True
        mj.mj_step1(m,a)
        check(i)
        trace.append(digest.digest())
        if a.qpos[2] < .65:
            assert i > 0
            break
        balanced = upright(a)
        if i >= 0:
            stable[i] = balanced
        if i == 4000:
            break
        policy.control(m,a)
        if at is None and r.start is not None:
            assert r.start == a.time
            at = i
        if arm == 'A' and policy.second is not None:
            if opened is None:
                opened = i
                assert opened >= at+250 and first.route == 'V'
            if again is None and policy.second.r.start is not None:
                assert policy.second.r.start == a.time
                again,route = i,policy.second.route
        for gate in ([first] if arm == 'C' else [first,policy.second] if arm == 'A' else []):
            if gate and gate.route != '-':
                assert all(map(math.isfinite,gate.features))
        digest.update(a.ctrl)
        mj.mj_step2(m,a)
        check(i+1)
        u = a.actuator_force
        ratio = np.max(abs(u)/m.actuator_ctrlrange[:,1])
        assert ratio <= 1
        peak = max(peak,ratio)
        f = [0.,0.]
        slip = 0.
        for j,c in enumerate(a.contact):
            g,b = c.geom
            if b == floor:
                g,b = b,g
            k = c.efc_address
            if g != floor or b not in soles or k < 0:
                continue
            assert c.dim >= 3 and abs(c.friction[0]-mu) < 1e-9
            mj.mj_contactForce(m,a,j,w)
            assert np.isfinite(w).all()
            n = max(0.,w[0])
            f[soles[b]] += n
            slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
        load = sum(f)
        assert math.isfinite(slip) and math.isfinite(load)
        if arm == 'A':
            policy.observe(balanced,f)
        if i >= 0:
            costs[i] = (slip/load if load else 0,load,u@u/m.nu)
    assert np.isfinite(costs[:i]).all()
    fall = i if a.qpos[2] < .65 else 4001
    score = ''.join('F' if fall <= t else 'S' if stable[t-250:t+1].all() else 'M'
                    for t in (2500,4000))
    decision = () if arm == 'R' else (first.route,first.features)
    return (score,2*i,hit,peak),trace,costs[:i],at,decision,(opened,again,route)


def triple(job):
    kind,grip,row,sign = job
    mu = grip/100
    alerts = []
    mj.set_mju_user_warning(alerts.append)
    try:
        m = model(kind,mu)
        r,c,a = [trial(m,mu,row,sign,arm,alerts) for arm in 'RCA']
        assert not alerts
        assert r[3] == c[3] == a[3] and c[4] == a[4]
        first = c[4][0]
        at = c[3]
        opened,again,route = a[5]
        pre = int(row.split()[3])//2
        n = len(c[1]) if at is None else pre+at+1
        assert r[1][:n] == c[1][:n]
        if first != 'V':
            assert r[:2] == c[:2] and np.array_equal(r[2],c[2])
        if route != 'R':
            assert c[:2] == a[:2] and np.array_equal(c[2],a[2])
        else:
            assert at < opened <= again
            n = pre+again+1
            assert c[1][:n] == a[1][:n] and np.array_equal(c[2][:again],a[2][:again])
        n = min(len(c[2]),len(a[2]))
        out = [first,*['-' if t is None else 2*t for t in (at,opened,again)],route]
        out += [''.join(v[0][0] for v in (r,c,a)),*(v[0][1] for v in (r,c,a))]
        out += [''.join(str(int(v[0][2])) for v in (r,c,a))]
        out += [round(10000*v[0][3]) for v in (r,c,a)]
        out += [*cost(r[2]),*cost(c[2])]
        if route == 'R':
            out += [*cost(a[2]),*cost(c[2][:n]),*cost(a[2][:n])]
        return ' '.join(map(str,out)), [v[1][-1] for v in (r,c,a)]
    except Exception as exc:
        raise RuntimeError((job,alerts)) from exc
    finally:
        mj.set_mju_user_warning(None)


if __name__ == '__main__':
    jobs = [(k,g,row,d) for k,g in [('O',55),('X',55),('O',85),('X',30)]
            for row in (grid if (k,g)==('O',55) else grid[:-2])
            for d in ([1] if row.startswith('Z ') else [1,-1])]
    names = [k+str(g)+row.split()[0]+('+' if d>0 else '-') for k,g,row,d in jobs]
    repeats = [names.index(x) for x in 'O55Z+ X55D2- O85E4+ X30D4-'.split()]
    assert len(jobs) == 96
    with ProcessPoolExecutor(2) as pool:
        runs = list(pool.map(triple,jobs+[jobs[i] for i in repeats]))
    assert runs[len(jobs):] == [runs[i] for i in repeats]
    for i,name in enumerate(names):
        if name.endswith('-') and runs[i][0] == runs[i-1][0]:
            continue
        if name.endswith('+') and (name.endswith('Z+') or runs[i][0] == runs[i+1][0]):
            name = name[:-1]
        print(name,runs[i][0])
