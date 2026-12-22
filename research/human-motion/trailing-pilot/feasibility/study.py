"""Fixed hindsight grid. No online selection."""
import sys, csv, math, hashlib
from copy import copy, deepcopy
from itertools import product
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor

D = Path(__file__).resolve().parent
sys.path.insert(0,str(D.parent))
from pilot import CAL, Pulse, Recovery, body, mj, np, push, s, surface, sustained

grid = list(product((0.,.10),(.2,.5),(.08,.18,.28)))
prior = list(csv.DictReader((D.parent/'pairs.csv').open()))


def offset(m,a,r,k,action):
    delay,bend,reach = action
    t = k*m.opt.timestep-delay
    if 0<t<.78:
        b = bend*(s(t/.08)-s((t-.10)/.15))
        p = reach*(s(t/.16)-s((t-.30)/.48))
        for j,v in zip((1,2,4),(p-b/2,b,-p-b/2)):
            h = r.trail+j
            lo,hi = m.actuator_ctrlrange[h]
            a.ctrl[h] = min(hi,max(lo,a.ctrl[h]+m.actuator_user[h,0]*v))


def study(name):
    if name in ('H','L'):
        _,y,x,ms = CAL[3]
        mu = .85 if name=='H' else .30
        saved = None
    else:
        saved = prior[name]
        y,x,ms,mu = map(float,(saved[k] for k in ('y','back','ms','grip')))
        ms = int(ms)
    m = surface(mu)
    assert m.opt.timestep==.002 and m.opt.cone==mj.mjtCone.mjCONE_ELLIPTIC
    ground = m.geom('ground').id
    sole = {m.geom(t+'_sole').id:i for i,t in enumerate(('left','right'))}
    force = np.zeros(6)
    probe = Pulse((-.07,0,.35,.18))
    snapshots = {}
    start = None
    trace = []

    def run(anchor=None,action=None):
        nonlocal start
        ref = anchor is None
        if ref:
            a,r,f,j = body.reset(m),Recovery(m),[0.,0.],-ms//2
            z = np.zeros((4000,6))
        else:
            data,servo,f,j = snapshots[anchor]
            a,r = copy(data),deepcopy(servo)
            z = base.copy()
        old = Pulse((-.07,0,.35,.18))
        old.gate = old.down = j
        good = True
        first = None
        chest = a.body('chest')
        for i in range(j,4001):
            if ref or i!=j:
                if ref and i==0:
                    push(m,a,y,x)
                mj.mj_step1(m,a)
                if a.qpos[2]<.65 or i==4000:
                    if i==4000:
                        good &= stable(a,chest)
                    break
                r.control(m,a)
            if i>=3750:
                good &= stable(a,chest)
            if ref and r.start is not None:
                if start is None:
                    start = i
                if probe.gate is None:
                    probe.add(m,a,r,f,i)  # zero offset at trigger
                for label,tick in [('E',start+75),('G',probe.gate),
                                   ('P',None if probe.gate is None else probe.gate+50)]:
                    if tick==i:
                        snapshots[label] = copy(a),deepcopy(r),f,i
            if action is not None:
                u = a.ctrl.copy()
                if action=='old':
                    old.add(m,a,r,f,i)
                else:
                    offset(m,a,r,i-j,action)
                if first is None and not np.array_equal(u,a.ctrl):
                    first = i
            mj.mj_step2(m,a)
            if ref or action is None:
                h = hashlib.sha256(a.qpos)
                h.update(a.qvel)
                h.update(a.ctrl)
                if ref:
                    trace.append(h.digest())
                else:
                    assert trace[i+ms//2]==h.digest()
            u = a.actuator_force
            assert np.all(np.abs(u)<=m.actuator_ctrlrange[:,1])
            f = [0.,0.]
            slip = 0.
            for l,c in enumerate(a.contact):
                g,h = c.geom
                if h==ground:
                    g,h = h,g
                t = c.efc_address
                if g!=ground or h not in sole or t<0:
                    continue
                assert c.dim>=3 and abs(c.friction[0]-mu)<1e-9
                mj.mj_contactForce(m,a,l,force)
                n = max(0.,force[0])
                f[sole[h]] += n
                slip += n*math.hypot(a.efc_vel[t+1],a.efc_vel[t+2])
            if i>=0:
                foot = (1+r.sign)//2 if r.start is not None else 0
                z[i] = (slip/sum(f) if sum(f) else 0,sum(f)<20,u@u/m.nu,
                        f[foot],*a.xpos[r.feet[foot],:2])
        assert math.isclose(a.time,(i+ms//2)*.002) and np.isfinite(z[:i]).all()
        state = 'F' if a.qpos[2]<.65 else 'S' if good else 'M'
        return state,z[:i],first

    status,raw,_ = run()
    base = np.zeros((4000,6))
    base[:len(raw)] = raw
    if saved:
        assert int(saved['gate'])==2*probe.gate and int(saved['down'])==2*probe.down
        check(saved,'A',status,raw,len(raw))
    rows = []
    for label in 'EGP':
        if label not in snapshots:
            rows.append([name,label,'skip'])
            continue
        a,r,f,j = snapshots[label]
        com = a.subtree_com[r.root]
        cp = com[:2]+a.subtree_linvel[r.root,:2]*math.sqrt(com[2]/-m.opt.gravity[2])
        err = (cp-a.xpos[r.feet,:2].mean(0)) @ a.xmat[r.feet,:6:3].mean(0)
        sign = 1 if err<0 else -1
        state,z,_ = run(label)
        assert state==status and np.array_equal(z,raw)
        old = run(label,'old')
        if saved and label=='G':
            check(saved,'B',*old[:2],min(len(raw),len(old[1])))
            assert 2*old[2]==int(saved['pulse'])
        trials = [run(label,(d,b,sign*p)) for d,b,p in grid]
        best = max(range(12),key=lambda k:(trials[k][0]=='S',trials[k][0]!='F',len(trials[k][1])))
        def mask(st):
            return '%03x'%sum(1<<k for k,v in enumerate(trials) if v[0]==st)
        def detail(v):
            st,q,k = v
            n = min(len(raw),len(q))
            def lag(t):
                return '-' if t is None else str(2*(t-j))
            low = sustained(q[:,3]<20,k,10) if k is not None else None
            up = sustained(q[:,3]>100,low+10,25) if low is not None else None
            df = sustained(abs(q[:n,3]-raw[:n,3])>=50,j,3)
            dx = sustained(np.linalg.norm(q[:n,4:]-raw[:n,4:],axis=1)>=.01,j,5)
            times = '/'.join(map(lag,(k,df,dx,low,up)))
            line = st+str(2*len(q))+':'+times+':'+cost(raw[:n])+':'+cost(q[:n])
            if status=='F' and st=='S':
                line += ':'+cost(q)
            return line
        extra = ' '.join(str(k)+'='+detail(v) for k,v in enumerate(trials)
                         if status=='F' and v[0]=='S' and k!=best)
        rows.append([name,label,2*start,2*j,msval(probe.down),round(1000*err,2),
                     *map(round,f[::r.sign]),status+str(2*len(raw)),mask('S'),mask('F'),
                     best,detail(old),detail(trials[best]),extra])
    return rows


def stable(a,chest):
    return chest.xmat[8]>=math.cos(math.radians(8)) and a.qpos[2]>=.85 and np.linalg.norm(a.qvel[:3])<=.20


def msval(i):
    return '-' if i is None else 2*i


def cost(z):
    return '%.2f/%d/%.2f/%d'%(2*z[:,0].sum(),2*z[:,1].sum(),np.sqrt(z[:,2].mean()),z[:,3].max())


def check(row,key,st,z,n):
    assert row[key][-1]==st and int(row['end'+key])==2*len(z)
    if key=='B':
        for col,x in zip(('slip','air','rms'),(2*z[:n,0].sum(),2*z[:n,1].sum(),np.sqrt(z[:n,2].mean()))):
            assert abs(float(row[col+key])-x)<1e-6


if __name__=='__main__':
    with ProcessPoolExecutor(2) as pool:
        cal = list(pool.map(study,['H','L']))
        test = list(pool.map(study,[10,18,34,40,30,32]))
    with (D/'rows.csv').open('w') as out:
        w = csv.writer(out,lineterminator='\n')
        w.writerow('case at start tick down cp lead trail base stable fall best old chosen otherRescues'.split())
        for group in cal+test:
            w.writerows(group)
