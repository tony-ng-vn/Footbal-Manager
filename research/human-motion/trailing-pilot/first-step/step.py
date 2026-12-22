"""First-step diagnostic at f56db29. Run from root with -B."""
import csv, sys, math, hashlib
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
D = Path(__file__).resolve().parent
sys.path.insert(0,str(D.parent))
from pilot import body, Recovery, mj, np, surface, push, sustained
import recovery

src = Path(recovery.__file__).read_bytes()
assert hashlib.sha256(src).hexdigest()=='22fe358e06a5bc79651434f9685e7dc0b12c77c293eb228750c2488e50eaeaf5'
assert src.count(b'back = 0.10 *')==1
ns = {}
exec(src.replace(b'back = 0.10 *',b'back = 0.00 *'),ns)
cases = [(0,0,342),(21.9,0,378),(25.9,0,418),(31.9,0,462),(37.9,0,508),
         (40.9,0,556),(44.9,0,612),(23.9,5,364),(28.9,9,448),(32.9,14,532),(38.9,18,628)]


def run(m,mu,y,x,ms,arm):
    a = body.reset(m)
    r = (ns['Recovery'] if arm=='N' else Recovery)(m)
    side = int(y<0)
    foot = r.feet[side]
    hip = r.hips[side]
    chest = a.body('chest')
    soles = [m.geom(t+'_sole').id for t in ('left','right')]
    floor = m.geom('ground').id
    w,v = np.zeros(6),np.zeros(6)
    z = np.zeros((4001,16))
    h = hashlib.sha256()
    prefix = start = None
    peak = 0.
    for i in range(-ms//2,4001):
        if i==0 and y:
            push(m,a,y,x)
        mj.mj_step1(m,a)
        mj.mj_subtreeVel(m,a)
        if i>=0:
            mj.mj_objectVelocity(m,a,mj.mjtObj.mjOBJ_BODY,chest.id,v,0)
            cx,cy,cz = chest.xmat[2::3]
            z[i,:6] = (a.subtree_linvel[r.root,0],math.degrees(math.atan2(cx,cz)),
                       v[1],a.xpos[foot,1]*(-1 if side else 1),cx,cy)
            z[i,15] = min(cz-math.cos(math.radians(8)),a.qpos[2]-.85,.2-np.linalg.norm(a.qvel[:3]))
        if a.qpos[2]<.65 or i==4000:
            break
        if arm=='S':
            body.control(m,a)
        else:
            r.control(m,a)
        if start is None and r.start is not None:
            start = i
            assert r.lead==hip and i>=0
        if start is not None and i==start+41:
            prefix = h.digest()
        mj.mj_step2(m,a)
        h.update(a.qpos)
        h.update(a.qvel)
        h.update(a.ctrl)
        u = a.actuator_force
        peak = max(peak,np.max(abs(u)/m.actuator_ctrlrange[:,1]))
        if i<0:
            continue
        f = [0.,0.]
        slip = fx = 0.
        for l,c in enumerate(a.contact):
            g,b = c.geom
            if floor not in (g,b) or c.efc_address<0:
                continue
            mj.mj_contactForce(m,a,l,w)
            fx += (1 if g==floor else -1)*(w[:3]@c.frame[::3])
            other = b if g==floor else g
            if other in soles:
                assert c.dim>=3 and abs(c.friction[0]-mu)<1e-9
                k = c.efc_address
                n = max(w[0],0.)
                f[soles.index(other)] += n
                slip += n*math.hypot(a.efc_vel[k+1],a.efc_vel[k+2])
        z[i,6:15] = (*a.ctrl[[hip+1,hip+2,hip+4]],r.target[hip+2],f[side],fx,
                     slip/sum(f) if sum(f) else 0,sum(f)<20,u@u/m.nu)
    assert peak<=1 and np.isfinite(z).all() and math.isclose(a.time,(i+ms//2)*.002)
    def score(k):
        if a.qpos[2]<.65 and i<=k:
            return 'L' if abs(cy)>=abs(cx) else 'B' if cx<0 else 'F'
        return 'S' if z[k-250:k+1,15].min()>=0 else 'M'
    return z[:i+1],start,score(2500)+score(4000),peak,h.digest(),prefix or h.digest()


def join(seq):
    return '/'.join(map(str,seq))


def event(t):
    return '-' if t is None else str(2*t)


def diff(a,b):
    n = min(len(a),len(b))-1
    d = a[:n]-b[:n]
    def onset(x,cut):
        both = [(t,sign) for sign in (-1,1) if (t:=sustained(sign*x>=cut,0,5)) is not None]
        if not both:
            return '.'
        t,sign = min(both)
        return ('+' if sign>0 else '-')+event(t)
    cmd = [event(sustained(abs(d[:,k])>1e-8,0,1)) for k in (6,7,8)]
    return join(cmd+[onset(d[:,k],c) for k,c in enumerate((.02,1,.2))]+
                [event(sustained(d[:,0]<=-.02,0,5))])


def load(z,t):
    if t is None:
        return '-'
    f = z[:-1,10]
    off = sustained(f<20,t,10)
    on = sustained(f>100,off+10,25) if off is not None else None
    land = sustained((f>100)&(z[:-1,3]-z[t,3]>=.03),off+10,25) if off is not None else None
    end = land if land is not None else min(len(f)-1,t+250)
    return join([event(off),event(on),event(land),round(1000*(z[end,3]-z[t,3])),round(f[end])])


def costs(z,n):
    q = z[:n]
    return '%.3f/%d/%.2f'%(2*q[:,12].sum(),2*q[:,13].sum(),np.sqrt(q[:,14].mean()))


def triple(job):
    mu,k,sign = job
    y,x,ms = cases[k]
    if not y and sign<0:
        ms = 662
    m = surface(mu)
    assert m.opt.timestep==.002 and m.opt.cone==mj.mjtCone.mjCONE_ELLIPTIC
    runs = [run(m,mu,sign*y,x,ms,a) for a in 'SRN']
    (s,*_), (r,t,*_), (b,u,*_) = runs
    n = min(len(r),len(b))-1
    assert t==u and runs[1][-1]==runs[2][-1] and np.array_equal(r[:n,9],b[:n,9])
    if t is None:
        assert len(set(q[4] for q in runs))==1
    def result(q):
        z,_,status,peak = q[:4]
        return status+str(2*(len(z)-1))+'/'+join(round(100*v) for v in z[-1,4:6])+'/'+str(round(100*peak))
    def impulse(z,i):
        return .002*z[:i,11].sum()
    def err(z):
        j = min(len(z)-1,150)
        return abs(impulse(z,j)-m.body_subtreemass[m.body('pelvis').id]*(z[j,0]-z[0,0]))
    row = [mu,k,sign,ms,event(t),*map(result,runs),costs(r,n),costs(b,n),
           load(r,t),load(b,t),join(event(sustained(z[:-1,0]<=-.02,0,5)) for z in (s,r,b)),diff(r,s),diff(r,b),
           join('%.3f'%impulse(z,min(150,len(z)-1)) for z in (s,r,b))]
    timeline = []
    if not x and y and sign==1 and t is not None:
        for i in sorted(set([0,t,t+1,t+10,t+20,t+40,t+41,t+60,t+80,t+110,t+150,t+200,t+250,len(r)-1])):
            for code,(z,*_) in zip('SRN',runs):
                if i>=len(z):
                    continue
                line = [2*i,code,*np.round(z[i,:3],4),round(impulse(z,i),3)]
                if i<len(z)-1:
                    line.extend([round(z[i,11]),round(z[i,10]),*np.round(z[i,6:9],3)])
                timeline.append(line)
    return row,timeline,max(err(q[0]) for q in runs),[q[4] for q in runs]


def write(name,header,rows):
    with (D/name).open('w') as f:
        w = csv.writer(f,lineterminator='\n')
        w.writerow(header.split())
        w.writerows(rows)


if __name__=='__main__':
    jobs = [(mu,k,s) for mu in (.85,.30) for k in range(11) for s in (1,-1)]
    repeats = [0,10,30,39]
    with ProcessPoolExecutor(2) as pool:
        results = list(pool.map(triple,jobs+[jobs[i] for i in repeats]))
    assert results[44:]==[results[i] for i in repeats]
    rows = [v[0] for v in results[:44]]
    write('cases.csv','mu k sign ms step S R N costR costN leadR leadN neg RS RN J',rows)
    ids = [i for i in range(0,44,2) if rows[i][1] in range(1,7) and rows[i][4]!='-']
    rep = min(ids,key=lambda i:(rows[i][6][1] in 'SM',rows[i][1]))
    write('trace.csv','ms arm vx pitch wy J Fx load hip knee ankle',results[rep][1])
    print('representative',rep,'max momentum error',max(q[2] for q in results))
    for i in range(0,44,2):
        if rows[i][1]:
            for j in range(4,16):
                a,b = rows[i][j],rows[i+1][j]
                if j in (5,6,7):
                    p,q,r,t = b.split('/')
                    b = join([p,q,-int(r),t])
                if a!=b:
                    print('mirror discrepancy',i,j,a,b)
