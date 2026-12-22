"""Directional first-request test on f56db29."""
import sys, math, hashlib, json, time
import xml.etree.ElementTree as ET
from pathlib import Path
from itertools import product
from concurrent.futures import ProcessPoolExecutor
D = Path(__file__).resolve().parent
SRC = Path('research/body').resolve()


def verify(data,expected):
    assert hashlib.sha256(data).hexdigest()==expected


verify((D.parent/'choice.py').read_bytes(),'b0f81e74012e60c50fe6e935734001901e35d012ba5ba7fa9a91ae91cbda6c2b')
sys.path[:0] = [str(D.parent),str(D.parents[1])]
from choice import Choice, Recovery, body, push, mj, np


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


def inertia(m,a,j,e):
    # j is outward coordinate, 1-j is pivot axis
    rot = a.ximat.reshape(-1,3,3)[:,1-j,:]
    return (rot**2*m.body_inertia).sum()+m.body_mass@((a.xipos[:,j]-e)**2+a.xipos[:,2]**2)


def score(m,a,j,s,e,c,v,h):
    mass,z = m.body_mass.sum(),c[2]
    d = s*(e-c[j])
    L = s*((2*j-1)*(-h[1-j])+mass*(z*v[j]-(c[j]-e)*v[2]))
    if L<=0:
        return 0.
    if d<=0:
        return math.inf
    height = d*d/(math.hypot(z,d)+z)
    return L/math.sqrt(2*inertia(m,a,j,e)*mass*(-m.opt.gravity[2])*height)


def sanity():
    for kind in 'OX':
        m = model(kind,.55)
        a = body.reset(m)
        c = a.subtree_com[m.body('pelvis').id]
        for j,s in product((0,1),(-1,1)):
            e = c[j]+s*.1
            v,h = np.zeros(3),np.zeros(3)
            v[j] = s
            q = score(m,a,j,s,e,c,v,h)
            assert q>0 and score(m,a,j,s,e,c,-v,h)==0
            h[1-j] = s*(1-2*j)
            assert score(m,a,j,s,e,c,v,h)>q
            assert score(m,a,j,s,c[j],c,v,h)==math.inf
            I = inertia(m,a,j,e)
            assert I>0 and abs(I-inertia(m,a,j,c[j])-75*.1**2)<1e-9
            axis = np.eye(3)[1-j]
            point = np.eye(3)[j]*e
            energy = sum(np.linalg.norm(np.cross(axis,p-point))**2*b+
                         (axis@r.reshape(3,3))**2@l for p,b,r,l in
                         zip(a.xipos,m.body_mass,a.ximat,m.body_inertia))
            assert abs(I-energy)<1e-9


class Direction:
    def __init__(self,m):
        self.r = Recovery(m)
        self.route = '-'
        self.scores = []

    def control(self,m,a,points):
        if self.route=='S':
            body.control(m,a)
            return
        r = self.r
        r.control(m,a)
        if self.route!='-' or r.start is None:
            return
        if not points:
            self.route = 'U'
            return
        for j,s in [(1,r.sign),(0,1),(0,-1)]:
            e = s*max(s*p[j] for p in points)
            self.scores.append(score(m,a,j,s,e,a.subtree_com[r.root],
                                     a.subtree_linvel[r.root],a.subtree_angmom[r.root]))
        y,f,b = self.scores
        self.route = 'R' if y>max(1,f,b) else 'S'
        if self.route=='S':
            body.control(m,a)


def trial(m,mu,y,x,arm):
    warnings = []
    mj.set_mju_user_warning(warnings.append)
    a = body.reset(m)
    p = Direction(m) if arm=='D' else Choice(m)
    control = body.control if arm=='S' else p.r.control if arm=='R' else p.control
    floor = m.geom('ground').id
    soles = {m.geom(t+'_sole').id for t in ('left','right')}
    chest = a.body('chest')
    limits = m.actuator_ctrlrange[:,1]
    state = mj.mjtState.mjSTATE_INTEGRATION
    buf = np.empty(mj.mj_stateSize(m,state))
    w = np.zeros(6)
    log = np.empty((4000,3))
    h = hashlib.sha256()
    trace = []
    at = None
    points = []
    result = ''
    ok = True
    try:
        for i in range(-253,4001):
            if i==0 and y:
                push(m,a,y,x)
            mj.mj_step1(m,a)
            mj.mj_getState(m,a,buf,state)
            if warnings or a.warning.number.any():
                raise ValueError((warnings,a.warning.number.tolist()))
            if not abs(a.time-(i+253)*.002)<1e-9:
                raise ValueError('clock')
            if not np.isfinite(buf).all() or not np.isfinite(a.qacc).all():
                raise ValueError('nonfinite')
            h.update(buf)
            trace.append(h.digest())
            if a.qpos[2]<.65:
                assert i>0
                result += 'F'*(2-len(result))
                break
            if 2250<=i<=2500 or i>=3750:
                ok &= (chest.xmat[8]>=math.cos(math.radians(8)) and
                       a.qpos[2]>=.85 and np.linalg.norm(a.qvel[:3])<=.20)
            if i in (2500,4000):
                result += 'S' if ok else 'M'
                ok = True
            if i==4000:
                break
            if arm=='D':
                control(m,a,points)
            else:
                control(m,a)
            if at is None and p.r.start is not None:
                at = i
            h.update(a.ctrl)
            mj.mj_step2(m,a)
            u = a.actuator_force
            if not (abs(u)<=limits).all() or not np.isfinite(a.qacc).all():
                raise ValueError('torque/acceleration')
            load = slip = 0.
            points = []
            collect = arm=='D' and at is None
            for l,c in enumerate(a.contact):
                g,b = c.geom
                if b==floor:
                    g,b = b,g
                k = c.efc_address
                if g!=floor or b not in soles or k<0:
                    continue
                assert c.dim>=3 and abs(c.friction[0]-mu)<1e-9
                mj.mj_contactForce(m,a,l,w)
                n = max(w[0],0.)
                load += n
                slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
                if collect and n>1:
                    points.append(tuple(c.pos[:2]))
            if not math.isfinite(load+slip):
                raise ValueError('contact')
            if i>=0:
                log[i] = (slip/load if load else 0,load<20,u@u/m.nu)
    except Exception as e:
        return f'{arm}@{2*i}ms {e!r} {warnings}'
    finally:
        mj.set_mju_user_warning(None)
    return result,trace,log[:i],at,p


def quartet(job):
    kind,mu,mag,deg,sign = job
    m = model(kind,mu)
    t = math.radians(deg)
    runs = [trial(m,mu,sign*mag*math.cos(t),mag*math.sin(t),k) for k in 'SRCD']
    errors = [r for r in runs if isinstance(r,str)]
    if errors:
        return dict(error=errors)
    s,r,c,d = runs
    at = r[3]
    end = len(r[1]) if at is None else at+254
    for v in (c,d):
        ref = s if v[4].route in ('V','S') else r
        if not (v[3]==at and s[1][:end]==r[1][:end]==v[1][:end] and
                v[:2]==ref[:2] and np.array_equal(v[2],ref[2])):
            return dict(error='parity')
    n = min(len(v[2]) for v in runs)
    def cost(v):
        z = v[2][:n]
        return [2*z[:,0].sum(),2*z[:,1].sum(),np.sqrt(z[:,2].mean())]
    return dict(status=[v[0] for v in runs],ends=[2*len(v[2]) for v in runs],
                at=None if at is None else 2*at,route=c[4].route+d[4].route,
                scores=d[4].scores,cost=list(map(cost,runs)),
                hashes=[v[1][-1].hex() for v in runs])


groups = list(product('OX',(.85,.55,.30)))
grid = list(product((19.45,24.45,29.45,34.45,39.45),range(-30,31,10),(1,-1)))
jobs = [(k,u,*g) for k,u in groups for g in grid+[(0,0,1)]]
repeat = [0,70,198,383]
raw = Path('artifacts/directional-f56db29.jsonl')

if __name__=='__main__':
    sanity()
    start = time.monotonic()
    raw.parent.mkdir(exist_ok=True)
    with raw.open('w') as out, ProcessPoolExecutor(2) as pool:
        for i,v in enumerate(pool.map(quartet,jobs+[jobs[i] for i in repeat])):
            print(json.dumps(v),file=out,flush=True)
            if i%50==0:
                print(i,round(time.monotonic()-start),flush=True)
    print('seconds',round(time.monotonic()-start))
