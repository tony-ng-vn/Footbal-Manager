"""Frozen paired audit. Run with -B from the repo root in the pinned environment."""
import hashlib
import inspect
import math
import sys
import warnings
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mujoco as mj
import numpy as np

HERE = Path(__file__).resolve().parent
SRC = Path('research/body').resolve()
sys.path[:0] = [str(SRC), str(HERE.parent)]
import body
from recovery import Recovery
from choice import Choice, push

assert __debug__ and mj.mj_versionString() == '3.3.7' and np.__version__ == '2.3.5'
warnings.simplefilter('error')
np.seterr(invalid='raise', over='raise', divide='raise')


def verify(data, expected):
    assert hashlib.sha256(data).hexdigest() == expected


verify(inspect.getsource(Choice).encode(), 'b344a8f4a87f13403cebe91b0ff1b09775521e0246e0551a9f328d48f52797f7')
verify(inspect.getsource(push).encode(), '24aa7c5e3775239271b298f849f8680be1ed0b442ef3e09f062f75bf1b3d750c')
verify((SRC/'body.py').read_bytes(), '66fc22b2d97f34bc11547c79fe7eb0c5344a59cfb6576183ab07d255ed49644f')
verify((SRC/'recovery.py').read_bytes(), '22fe358e06a5bc79651434f9685e7dc0b12c77c293eb228750c2488e50eaeaf5')
verify((SRC/'player.xml').read_bytes(), 'd0c282edae60d2edfa4169c0e2fa3356195d9875582288bc151f8f1bfdd583e4')
plan = (HERE/'plan.txt').read_bytes()
verify(plan, 'd26147de9ced310402b02a569f402ce94c9b2dec4f71accd72a7b62e2605504a')
grid = plan.decode().split('delay_ms follow\n')[1].split('\n\n')[0].splitlines()


def model(kind, mu):
    ref = body.make_model()
    m = ref
    if kind == 'X':
        root = ET.parse(SRC/'player.xml').getroot()
        for side in ('left_', 'right_'):
            for joint, child, off in [('thigh','shin','0.03990768034877086 0 -0.47'),
                                      ('shin','foot','-0.03990768034877086 0 -0.41')]:
                link = root.find(f".//body[@name='{side}{joint}']")
                link.find('geom').set('fromto', '0 0 0 '+off)
                link.find(f"body[@name='{side}{child}']").set('pos', off)
        xml = ET.tostring(root)
        verify(xml, 'b716903ba011b152f895f6947997d804b3e9bfd5108e77c3db876018a690b48b')
        m = mj.MjModel.from_xml_string(xml.decode())
        for key in ('body_mass','qpos0','actuator_ctrlrange','actuator_gear','actuator_user'):
            assert np.array_equal(getattr(m,key), getattr(ref,key))
    assert m.nu == 27 and abs(m.body_mass.sum()-75) < 1e-10
    assert m.opt.timestep == .002 and m.opt.cone == mj.mjtCone.mjCONE_ELLIPTIC
    assert m.actuator_ctrllimited.all() and (m.actuator_gear[:,0] == 1).all()
    assert not m.actuator_ctrlrange.sum(1).any()
    ground = m.geom('ground')
    ground.priority[0] = 1 + m.geom_priority.max()
    ground.friction[0] = mu
    return m


def trial(m, mu, row, sign, arm, alerts):
    label, y, back, ms, delay, follow = row.split()
    pre = int(ms)//2
    assert pre*2 == int(ms) and int(delay)%2 == 0
    a = body.reset(m)
    gate = Choice(m)
    r = Recovery(m)
    control = dict(S=body.control, R=r.control, C=gate.control)[arm]
    floor = m.geom('ground').id
    soles = {m.geom(k+'_sole').id for k in ('left','right')}
    chest = a.body('chest')
    kind = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,kind))
    wrench = np.empty(6)
    digest = hashlib.sha256()
    trace, history = [], []
    costs = np.empty((4000,3))
    stable = np.zeros(4001, dtype=bool)
    route, at, features = '-', None, ('','')
    peak = 0.
    applied = False

    def check(tick):
        assert not alerts and not a.warning.number.any(), (alerts, a.warning.number)
        assert abs(a.time - (pre+tick)*.002) < 1e-9
        mj.mj_getState(m,a,state,kind)
        assert np.isfinite(state).all() and np.isfinite(a.qacc).all()
        digest.update(state)

    for i in range(-pre,4001):
        if i == 0 and float(y):
            push(m,a,sign*float(y),float(back))
        if int(delay) and 2*i == int(delay) and a.qpos[2] >= .65:
            push(m,a,sign*float(follow),0.)
            applied = True
        mj.mj_step1(m,a)
        check(i)
        trace.append(digest.digest())
        if a.qpos[2] < .65:
            assert i > 0
            break
        if 2250 <= i <= 2500 or i >= 3750:
            assert math.isfinite(chest.xmat[8])
            stable[i] = (chest.xmat[8] >= math.cos(math.radians(8)) and
                         a.qpos[2] >= .85 and np.linalg.norm(a.qvel[:3]) <= .20)
        if i == 4000:
            break
        control(m,a)
        if at is None and arm != 'S':
            vx, vy = a.subtree_linvel[r.root,:2]
            assert math.isfinite(vx) and math.isfinite(vy)
            if arm == 'R':
                history.append((vx,vy))
                com = a.subtree_com[r.root]
                cp = com[1] + vy*math.sqrt(com[2]/-m.opt.gravity[2])
                assert math.isfinite(cp)
                left, right = a.xpos[r.feet,1]
                assert (r.start is None) == (right < cp < left)
                if r.start is not None:
                    assert r.start == a.time
                    at = i
                    x,yv = np.array(history[-30:]).T
                    hi,lo = features = (abs(yv).max(),x.min())
                    route = 'V' if hi <= .36 and lo <= -.03 else 'R'
            elif gate.r.start is not None:
                assert gate.r.start == a.time
                at,route,features = i,gate.route,gate.features
        digest.update(a.ctrl)
        mj.mj_step2(m,a)
        check(i+1)
        u = a.actuator_force
        ratio = np.max(abs(u)/m.actuator_ctrlrange[:,1])
        assert ratio <= 1
        peak = max(peak,ratio)
        load = slip = 0.
        for j,c in enumerate(a.contact):
            g,b = c.geom
            if b == floor:
                g,b = b,g
            k = c.efc_address
            if g != floor or b not in soles or k < 0:
                continue
            assert c.dim >= 3 and abs(c.friction[0]-mu) < 1e-9
            mj.mj_contactForce(m,a,j,wrench)
            assert np.isfinite(wrench).all()
            n = max(0.,wrench[0])
            load += n
            slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
        assert math.isfinite(load) and math.isfinite(slip)
        if i >= 0:
            costs[i] = (slip/load if load else 0,load,u@u/m.nu)
    assert np.isfinite(costs[:i]).all()
    if arm == 'C':
        assert route == gate.route and features == gate.features
    fall = i if a.qpos[2] < .65 else 4001
    result = ''.join('F' if fall <= t else 'S' if stable[t-250:t+1].all() else 'M'
                     for t in (2500,4000))
    return (result,2*i,peak,applied),trace,costs[:i],(at,route,features)


def cost(z):
    return (round(2000*z[:,0].sum()), 2*int((z[:,1]<20).sum()),
            round(10*z[:,1].mean()), round(100*z[:,2].mean()**.5))


def triple(job):
    kind, grip, row, sign = job
    mu = grip/100
    alerts = []
    mj.set_mju_user_warning(alerts.append)
    try:
        m = model(kind,mu)
        s,r,c = [trial(m,mu,row,sign,a,alerts) for a in 'SRC']
        assert not alerts
        assert r[3] == c[3]
        at,route,features = r[3]
        end = len(r[1]) if at is None else int(row.split()[3])//2+at+1
        assert s[1][:end] == r[1][:end] == c[1][:end]
        chosen = s if route == 'V' else r
        assert chosen[:2] == c[:2] and np.array_equal(chosen[2],c[2])
        n = min(len(r[2]),len(c[2]))
        out = [route, *([] if at is None else [2*at, *(round(v*1e6) for v in features)])]
        out += [''.join(v[0][0] for v in (s,r,c)), *(v[0][1] for v in (s,r,c))]
        out += [''.join(str(int(v[0][3])) for v in (s,r,c))]
        out += [round(10000*v[0][2]) for v in (s,r)]
        out += [*cost(s[2]),*cost(r[2])]
        if route == 'V':
            out += [*cost(r[2][:n]),*cost(c[2][:n])]
        return ' '.join(map(str,out)), [v[1][-1] for v in (s,r,c)]
    except Exception as exc:
        raise RuntimeError((job,alerts)) from exc
    finally:
        mj.set_mju_user_warning(None)


if __name__ == '__main__':
    cases = [(k,g,row,d) for k in 'OX' for g in (85,55,30)
             for row in grid for d in ([1] if row.startswith('Q ') else [1,-1])]
    names = [k+str(g)+row.split()[0]+('+' if d>0 else '-') for k,g,row,d in cases]
    repeats = [names.index(x) for x in 'O85Q+ X55B2+ O30B6- X85D4+ O55T1- X30T4+'.split()]
    assert len(cases) == 294
    with ProcessPoolExecutor(2) as pool:
        runs = list(pool.map(triple,cases+[cases[i] for i in repeats]))
    assert runs[len(cases):] == [runs[i] for i in repeats]
    for i,name in enumerate(names):
        if name.endswith('-') and runs[i][0] == runs[i-1][0]:
            continue
        if name.endswith('+') and (name.endswith('Q+') or runs[i][0] == runs[i+1][0]):
            name = name[:-1]
        print(name, runs[i][0])
