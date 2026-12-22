"""One frozen selector, f56db29."""
import csv, hashlib, math, sys
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
D = Path(__file__).resolve().parent
sys.path.insert(0,str(D.parent))
from pilot import Recovery, body, mj, np, push, surface

cases = [(0,0,334),(15.6,0,362),(23.6,0,402),(28.6,0,446),(35.6,0,482),
         (41.6,0,524),(17.6,4,352),(22.6,3,388),(23.6,7,428),(25.6,5,472),
         (26.6,10,512),(29.6,6,558),(34.6,13,602),(25.6,-6,632)]


class Choice:
    def __init__(self,m):
        self.r = Recovery(m)
        self.history = deque(maxlen=30)
        self.route = '-'
        self.features = ('','')

    def control(self,m,a):
        if self.route=='V':
            body.control(m,a)
            return
        self.r.control(m,a)  # refreshes subtree_linvel via mj_subtreeVel
        if self.route=='-':
            x,y = a.subtree_linvel[self.r.root,:2]
            self.history.append((abs(y),x))
            if self.r.start is not None:
                lateral,forward = zip(*self.history)
                hi,lo = self.features = max(lateral),min(forward)
                if hi<=.36 and lo<=-.03:
                    self.route = 'V'
                    body.control(m,a)
                else:
                    self.route = 'R'


def trial(m,mu,y,x,ms,arm):
    warnings = []
    mj.set_mju_user_warning(warnings.append)
    a = body.reset(m)
    p = Choice(m)
    control = dict(S=body.control,R=p.r.control,C=p.control)[arm]
    chest = a.body('chest')
    floor = m.geom('ground').id
    soles = [m.geom(t+'_sole').id for t in ('left','right')]
    w = np.zeros(6)
    kind = mj.mjtState.mjSTATE_INTEGRATION
    state = np.empty(mj.mj_stateSize(m,kind))
    digest = hashlib.sha256()
    trace = []
    costs = np.empty((4000,3))
    at = None
    result = ''
    peak = 0.
    good = True
    def check(t):
        if warnings or a.warning.number.any():
            raise ValueError(str(warnings)+str(a.warning.number.tolist()))
        if not abs(a.time-t*.002)<=1e-9:
            raise ValueError('clock/reset '+str(a.time))
        mj.mj_getState(m,a,state,kind)
        if not np.isfinite(state).all() or not np.isfinite(a.qacc).all():
            raise ValueError('nonfinite')
        digest.update(state)
    try:
        for i in range(-ms//2,4001):
            if i==0 and y:
                push(m,a,y,x)
            mj.mj_step1(m,a)
            check(i+ms//2)
            trace.append(digest.digest())
            if a.qpos[2]<.65:
                if i<=0:
                    raise ValueError('initial fall')
                result += 'F'*(2-len(result))
                break
            if 2250<=i<=2500 or i>=3750:
                good &= (chest.xmat[8]>=math.cos(math.radians(8)) and
                         a.qpos[2]>=.85 and np.linalg.norm(a.qvel[:3])<=.20)
            if i in (2500,4000):
                result += 'S' if good else 'M'
                good = True
            if i==4000:
                break
            control(m,a)
            if at is None and p.r.start is not None:
                at = i
            digest.update(a.ctrl)
            mj.mj_step2(m,a)
            check(i+ms//2+1)
            u = a.actuator_force
            ratio = np.max(abs(u)/m.actuator_ctrlrange[:,1])
            if not ratio<=1:
                raise ValueError('torque')
            peak = max(peak,ratio)
            load = slip = 0.
            for j,c in enumerate(a.contact):
                g,b = c.geom
                if b==floor:
                    g,b = b,g
                k = c.efc_address
                if g!=floor or b not in soles or k<0:
                    continue
                if c.dim<3 or not abs(c.friction[0]-mu)<1e-9:
                    raise ValueError('contact')
                mj.mj_contactForce(m,a,j,w)
                if not np.isfinite(w).all():
                    raise ValueError('force')
                n = max(0.,w[0])
                load += n
                slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
            if not math.isfinite(slip):
                raise ValueError('slip')
            if i>=0:
                costs[i] = (slip/load if load else 0,load<20,u@u/m.nu)
    except Exception as e:
        return f'{arm}@{2*i}ms {e}'
    finally:
        mj.set_mju_user_warning(None)
    return [result,2*i,round(peak,5)],trace,costs[:i],at,p


def triple(job):
    mu,k,sign = job
    y,x,ms = cases[k]
    if sign<0 and not y:
        ms = 674
    row = [mu,k,sign*y,x,ms]
    m = surface(mu)
    assert m.opt.timestep==.002 and m.opt.cone==mj.mjtCone.mjCONE_ELLIPTIC
    assert np.all(m.actuator_gear[:,0]==1) and np.all(m.actuator_ctrlrange.sum(1)==0)
    runs = [trial(m,mu,sign*y,x,ms,a) for a in 'SRC']
    errors = [v for v in runs if isinstance(v,str)]
    if errors:
        return row+['INVALID',' '.join(errors)],None
    s,r,c = runs
    at,p = c[3:]
    chosen = s if p.route=='V' else r
    end = len(c[1]) if at is None else ms//2+at+1
    if not (at==r[3] and s[1][:end]==r[1][:end]==c[1][:end] and
            chosen[1]==c[1] and chosen[0]==c[0] and np.array_equal(chosen[2],c[2])):
        return row+['INVALID','parity'],None
    n = min(len(r[2]),len(c[2]))
    def cost(v):
        z = v[2][:n]
        return [round(float(t),5) for t in (2*z[:,0].sum(),2*z[:,1].sum(),np.sqrt(z[:,2].mean()))]
    row += [p.route,'' if at is None else 2*at,*[round(t,7) if t!='' else '' for t in p.features]]
    return row+s[0]+r[0]+c[0]+cost(r)+cost(c),[v[1][-1] for v in runs]


if __name__=='__main__':
    jobs = [(mu,k,s) for mu in (.85,.30) for k in range(14) for s in (1,-1)]
    repeats = [0,8,44,55]
    with ProcessPoolExecutor(2) as pool:
        data = list(pool.map(triple,jobs+[jobs[i] for i in repeats]))
    bad = [(i,r) for i,(r,h) in enumerate(data) if h is None]
    print('invalid',bad,'repeat parity',data[56:]==[data[i] for i in repeats])
    rows = [r for r,h in data[:56]]
    with (D/'cases.csv').open('w') as f:
        w = csv.writer(f,lineterminator='\n')
        w.writerow('mu k y back ms route at maxY minX S endS peakS R endR peakR C endC peakC slipR airR rmsR slipC airC rmsC'.split())
        w.writerows(rows)
    if bad:
        with (D/'invalid.csv').open('w') as f:
            csv.writer(f,lineterminator='\n').writerows([i,*r] for i,r in bad)
    for i in range(0,56,2):
        if rows[i][1] and rows[i][5:]!=rows[i+1][5:]:
            print('mirror difference',i)
