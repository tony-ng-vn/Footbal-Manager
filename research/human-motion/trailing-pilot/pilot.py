"""trailing-pilot, f56db29. Run from root with -B."""
import csv
import hashlib
import itertools
import math
from pathlib import Path
import sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import mujoco as mj

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "body"))
import body
from recovery import Recovery, _smooth as s
from transfer.footing import surface

# Group, lateral impulse (positive from right shoulder), backward, onset ms.
CAL = [('Q',0,0,348), ('M',-16.3,4,414), ('L',32.3,0,526),
       ('B',-24.3,9,436), ('B',26.3,13,604), ('D',-30.3,16,492),
       ('D',33.3,21,368), ('D',-35.3,11,644)]
TEST = [('Q',0,0,354), ('M',14.7,5,424), ('M',19.7,7,554),
        ('L',28.7,0,486), ('L',36.7,0,638), ('B',22.7,8,356),
        ('B',24.7,12,406), ('B',26.7,17,544), ('D',29.7,10,464),
        ('D',31.7,14,592), ('D',33.7,19,392), ('D',35.7,23,666)]
GRID = [(c,d,b,p) for c,d,(b,p) in itertools.product(
    (-.03,-.07),(0,20),((.2,.08),(.35,.18),(.5,.28)))]


def push(m,a,y,x):
    mj.mj_forward(m,a)
    rhs = np.zeros((1,m.nv))
    point = a.body(('right' if y>0 else 'left')+'_upper_arm').xpos
    mj.mj_applyFT(m,a,[-x,y,0],np.zeros(3),point,m.body('chest').id,rhs[0])
    dv = np.empty_like(rhs)
    mj.mj_solveM(m,a,dv,rhs)
    a.qvel[:] += dv[0]
    mj.mj_forward(m,a)


class Pulse:
    def __init__(self,setting):
        self.c,self.delay,self.b,self.p = setting
        self.low = self.high = 0
        self.down = self.gate = self.first = None
        self.swing = False
        self.capture = 0.

    def add(self,m,a,r,f,i):
        if r.start is None:
            return
        lead,trail = r.feet[::r.sign]
        if not hasattr(self,'y'):
            self.y = a.xpos[lead,1]
        if self.down is None:
            force = f[(1-r.sign)//2]
            self.low = self.low+1 if force<20 else 0
            self.swing |= self.low>=10
            self.high = self.high+1 if force>100 else 0
            if self.swing and self.high>=2 and r.sign*(a.xpos[lead,1]-self.y)>=.03:
                self.down = i
            else:
                return
        if self.gate is None:
            if i-self.down>80:
                return
            com = a.subtree_com[r.root]
            cp = com[:2]+a.subtree_linvel[r.root,:2]*math.sqrt(com[2]/-m.opt.gravity[2])
            err = (cp-a.xpos[r.feet,:2].mean(0)) @ a.xmat[r.feet,:6:3].mean(0)
            if err>=self.c or f[(1-r.sign)//2]<=100:
                return
            self.gate,self.capture = i,err
        t = (i-self.gate-self.delay)*.002
        if 0<t<.78:
            b = self.b*(s(t/.08)-s((t-.10)/.15))
            p = self.p*(s(t/.16)-s((t-.30)/.48))
            for j,v in zip((1,2,4),(p-b/2,b,-p-b/2)):
                k = r.trail+j
                lo,hi = m.actuator_ctrlrange[k]
                u = min(hi,max(lo,a.ctrl[k]+m.actuator_user[k,0]*v))
                if self.first is None and u!=a.ctrl[k]:
                    self.first = i
                a.ctrl[k] = u


def run(m,grip,case,setting):
    group,y,x,ms = case
    a = body.reset(m)
    r = Recovery(m)
    policy = Pulse(setting) if setting else None
    ground = m.geom('ground').id
    soles = {m.geom(side+'_sole').id:j for j,side in enumerate(('left','right'))}
    chest = a.body('chest')
    force = np.zeros(6)
    f = [0.,0.]
    log = np.zeros((4000,6))
    digest = hashlib.sha256()
    states = ''
    ok = True
    peak = 0.
    start = None
    for i in range(-ms//2,4001):
        if i==0 and y:
            push(m,a,y,x)
        mj.mj_step1(m,a)
        if a.qpos[2]<.65:
            assert i>0
            states += 'F'*(2-len(states))
            break
        if 2250<=i<=2500 or i>=3750:
            ok &= (chest.xmat[8]>=math.cos(math.radians(8)) and
                   a.qpos[2]>=.85 and np.linalg.norm(a.qvel[:3])<=.20)
        if i in (2500,4000):
            states += 'S' if ok else 'M'
            ok = True
        if i==4000:
            break
        r.control(m,a)
        if r.start is not None and start is None:
            start = i
        if policy:
            policy.add(m,a,r,f,i)
        mj.mj_step2(m,a)
        digest.update(a.qpos)
        digest.update(a.qvel)
        digest.update(a.ctrl)
        u = a.actuator_force
        peak = max(peak,np.max(np.abs(u)/m.actuator_ctrlrange[:,1]))
        f = [0.,0.]
        slip = 0.
        for j,c in enumerate(a.contact):
            g,h = c.geom
            if h==ground:
                g,h = h,g
            k = c.efc_address
            if g!=ground or h not in soles or k<0:
                continue
            assert c.dim>=3 and abs(c.friction[0]-grip)<1e-9
            mj.mj_contactForce(m,a,j,force)
            n = max(0.,force[0])
            f[soles[h]] += n
            slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
        if i>=0:
            trail = (1+r.sign)//2 if start is not None else 0
            log[i] = (slip/sum(f) if sum(f) else 0,sum(f)<20,u@u/m.nu,
                      f[trail],*a.xpos[r.feet[trail],:2])
    assert peak<=1 and math.isclose(a.time,(i+ms//2)*.002)
    assert np.isfinite(log).all()
    return states,log[:i],digest.digest(),start,policy,peak,chest.xmat[2] if states.endswith('F') else ''


def sustained(mask,k,n):
    for i in np.flatnonzero(mask[k:])+k:
        if i+n<=len(mask) and mask[i:i+n].all():
            return i


def ms(i,origin=0):
    return '' if i is None else 2*(i-origin)


def pair(a,b):
    A,L,h,start,_,pa,xa = a
    B,R,g,_,p,pb,xb = b
    if p.gate is None:
        assert h==g and A==B and np.array_equal(L,R)
    n = min(len(L),len(R))
    def costs(z):
        return (2*z[:n,0].sum(),int(2*z[:n,1].sum()),np.sqrt(z[:n,2].mean()))
    action = ['']*4
    if p.first is not None:
        k = p.first
        unload = sustained(R[:,3]<20,k,10)
        reload = sustained(R[:,3]>100,unload+10,25) if unload is not None else None
        motion = sustained(np.linalg.norm(R[:n,4:]-L[:n,4:],axis=1)>=.01,k,5)
        action = [p.capture*1000,ms(motion,k),ms(unload,k),ms(reload,k)]
    return [A,B,ms(len(L)),ms(len(R)),*costs(L),*costs(R),ms(start),ms(p.down),
            ms(p.gate),ms(p.first),*action,pa,pb,xa,xb]


def batch(job):
    grip,case,settings,repeat = job
    m = surface(grip)
    assert m.opt.timestep==.002 and m.opt.cone==mj.mjtCone.mjCONE_ELLIPTIC
    assert np.all(m.actuator_gear[:,0]==1) and np.all(m.actuator_ctrlrange.sum(1)==0)
    a = run(m,grip,case,None)
    rows = []
    for j in settings:
        b = run(m,grip,case,GRID[j])
        row = pair(a,b)
        if repeat:
            c,d = (run(m,grip,case,q) for q in (None,GRID[j]))
            assert pair(c,d)==row and (a[2],b[2])==(c[2],d[2])
        rows.append(row)
    return rows


def write(name,header,rows):
    with (HERE/name).open('w') as f:
        w = csv.writer(f,lineterminator='\n')
        w.writerow(header.split())
        for row in rows:
            w.writerow([round(float(x),6) if isinstance(x,float) else x for x in row])


if __name__=='__main__':
    mode = sys.argv[1]
    assert mode in ('cal','test')
    cal = mode=='cal'
    if cal:
        settings = range(len(GRID))
        cases = CAL
    else:
        with (HERE/'freeze.csv').open() as f:
            winner = next(csv.DictReader(f))
        settings = [int(winner['id'])]
        cases = [(g,y*t,x,ms0 if y or t==1 else 572) for g,y,x,ms0 in TEST for t in (1,-1)]
    jobs = [(mu,c,settings,not cal and i in (0,18))
            for mu in (.85,.30) for i,c in enumerate(cases)]
    with ProcessPoolExecutor(2) as pool:
        data = list(pool.map(batch,jobs))
    if cal:
        scores = []
        for j,rows in enumerate(zip(*data)):
            saves = sum(r[0][-1]=='F' and r[1][-1]!='F' for r in rows)
            lost = sum(r[0][-1]!='F' and r[1][-1]=='F' for r in rows)
            diff = sum(r[7]-r[4] for r in rows)/16
            trig = sum(r[12]!='' for r in rows)
            unwanted = sum(r[12]!='' and r[0][-1]=='S' for r in rows)
            scores.append([j,*GRID[j],saves,lost,saves-lost,diff,trig,unwanted])
        scores.sort(key=lambda r:(-r[7],r[8],r[10],r[0]))
        write('freeze.csv','id cut delayTicks bend reach saves lost net deltaMM gates stableGates',scores)
    else:
        write('pairs.csv','id group y back ms grip A B endA endB slipA airA rmsA slipB airB rmsB '
              'start down gate pulse capture motion unload reload peakA peakB fallX_A fallX_B',
              [[i,*c,mu,*rows[0]] for i,((mu,c,_,_),rows) in enumerate(zip(jobs,data))])

