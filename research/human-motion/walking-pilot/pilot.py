"""Run from checkout root. SI, 500 Hz, ideal state, flat floor."""
import sys, json, hashlib
from pathlib import Path
import numpy as np
import mujoco as mj
sys.path.insert(0, "research/body")
import body

dt, T, swing, start, n = .002, .72, .60, 1.6, 6
stop = start + (n-1)*T + swing
time = np.arange(round((stop+2.5)/dt))*dt
sides = ("left","right")

def smooth(u):
    x = np.clip(u,0,1)
    return x**3*(10+x*(-15+6*x))

def plan(x0,speed,lead,count):
    # Ankle paths and left load fraction. Stop requests one closing step.
    t = time
    f = np.zeros((len(t),2,6))
    f[:,:,1] = [.115,-.115]
    f[:,:,2] = .09
    w = np.full(len(t),.5)
    for k in range(count+1):
        i = (k+lead)%2
        u = t-start-k*T
        w += (i-w[-1])*smooth(1+u/(T-swing))
        f[:,i,0] += (min(k+1,count)*T*speed-f[-1,i,0])*smooth(u/swing)
        f[:,i,2] += .035*smooth(1-abs(2*u/swing-1))
    w += (.5-w[-1])*smooth((t-start-count*T-swing)/.26)
    zmp = f[:,1,:2]+w[:,None]*(f[:,0,:2]-f[:,1,:2])
    zmp[:,0] += x0+.012*smooth(t/.9)
    # Bounded LIPM solution via symmetric exponential filtering.
    a = np.exp(-dt*np.sqrt(9.81/.97))
    c = zmp.copy()
    for j in range(len(t)-2,-1,-1):
        c[j] += a*(c[j+1]-c[j])
    for j in range(1,len(t)):
        c[j] += a*(c[j-1]-c[j])
    p = np.zeros((len(t),33))
    p[:,:2] = c
    p[:,2] = .969999-.050*smooth(t/.9)
    p[:,21:] = f.reshape(-1,12)
    v = np.gradient(p,dt,axis=0)
    return p,v,np.gradient(v,dt,axis=0),w

def rot(r):
    return .5*(r[[7,2,3]]-r[[5,6,1]])

def walker(m,d,speed,lead):
    x0 = d.subtree_com[1,0]
    P,V,A,W = plan(x0,speed,lead,12)
    feet = [m.body(s+"_foot").id for s in sides]
    J = np.eye(33)
    q = np.zeros(33)
    gain = np.repeat([6.,16.,18.,24.,40.],[2,1,3,15,12])
    for j,t in enumerate(time):
        if j == round(stop/dt):
            P,V,A,W = plan(x0,speed,lead,n)
        w = W[j]
        old = J.copy()
        mj.mj_jacSubtreeCom(m,d,J[:3],1)
        J[2] = 0
        J[2,2] = 1
        J[3:6,3:6] = d.xmat[1].reshape(3,3)
        q[:2] = d.subtree_com[1,:2]
        q[2] = d.qpos[2]
        q[3:6] = rot(d.xmat[1])
        q[6:21] = d.qpos[7:22]
        for b,h in zip(feet,(21,27)):
            mj.mj_jac(m,d,J[h:h+3],J[h+3:h+6],d.xpos[b],b)
            q[h:h+3] = d.xpos[b]
            q[h+3:h+6] = rot(d.xmat[b])
        # Task accelerations, including measured velocity and Jdot*v.
        acc = A[j]+gain*(gain*(P[j]-q)+2*(V[j]-J@d.qvel))
        dd = np.linalg.solve(J,acc-((J-old)@d.qvel)/dt)
        tau = np.empty(33)
        mj.mj_mulM(m,d,tau,dd)
        tau += d.qfrc_bias-d.qfrc_passive
        # Split required wrench about projected ankles. Subtract virtual
        # reactions from inverse dynamics. Only hinge torques reach mj_step2.
        B = w*J[21:27]+(1-w)*J[27:]
        wrench = np.linalg.solve(B[:,:6].T,tau[:6])
        tau -= B.T@wrench
        d.ctrl[:] = np.clip(tau[6:],*m.actuator_ctrlrange.T)
        yield np.flatnonzero(d.ctrl != tau[6:])

def trial(mode,speed=.42,lead=0):
    m = body.make_model()
    ids = [m.geom(s+"_sole").id for s in sides]
    if mode=="off":
        m.geom_contype[ids] = m.geom_conaffinity[ids] = 0
    d = body.reset(m)
    assert m.nu==27 and m.opt.timestep==dt and m.geom("ground").id==0
    step = walker(m,d,speed,lead)
    tilt = d.body("chest").xmat
    log = np.zeros((len(time),15))
    clipped = other = 0
    first = None
    margin = np.inf
    point = 0.
    for j,t in enumerate(time):
        mj.mj_step1(m,d)
        r = log[j]
        margin = min(margin,min(d.qpos[7:]-m.jnt_range[1:,0]),
                     min(m.jnt_range[1:,1]-d.qpos[7:]))
        r[:3] = d.qpos[:3]
        r[3] = np.linalg.norm(d.qvel[:3])
        r[4] = np.degrees(np.arccos(np.clip(tilt[8],-1,1)))
        r[5:7] = d.geom_xpos[ids,0]
        r[7:9] = d.geom_xpos[ids,2]-(abs(d.geom_xmat[ids,6:])@m.geom_size[ids[0]])
        if mode=="stance":
            body.control(m,d)
        else:
            hit = next(step)
            if len(hit):
                clipped += 1
                if first is None:
                    first = [t,m.joint(1+hit[0]).name]
        mj.mj_step2(m,d)
        r[13:] = [d.ctrl@d.ctrl,max(abs(d.ctrl))]
        # Constraint velocities are pre-integration, forces from this step.
        for c in d.contact:
            if 0 not in c.geom or c.efc_address<0:
                continue
            g = sum(c.geom)
            a = c.efc_address
            F = d.efc_force[a]
            if g not in ids:
                other += int(F>0)
                continue
            i = ids.index(g)
            r[9+i] += F
            v = np.hypot(*d.efc_vel[a+1:a+3])
            r[11+i] += F*v
            if F>=1:
                point = max(point,v)
        if r[2]<.65:
            break
    assert abs(d.time-(j+1)*dt)<1e-7 and np.isfinite(log).all()
    L = log[:j+1]
    F = L[:,9:11]
    slip = L[:,11:13]/np.maximum(F,1e-12)
    travel = dt*slip.sum(0)
    air = dt*sum(F.sum(1)<1)
    events = []
    for i in range(2):
        z = L[:,7+i]
        edges = np.diff(((z>0)&(F[:,i]==0)).astype(int))
        for a in np.where(edges==1)[0]:
            ends = np.where(edges[a+1:]==-1)[0]
            if not len(ends):
                continue
            b = a+2+ends[0]
            h = max(z[a+1:b])
            if (b-a-1)*dt<.04 or h<.01:
                continue
            dx = L[b,5+i]-L[a,5+i]
            # Best continuous 60 ms normal-force floor starting within 100 ms.
            load = max((min(F[k:k+30,i]) for k in range(b,min(b+51,len(L)-29))),default=0.)
            events.append((time[b],i,(b-a-1)*dt,h,dx,L[b,5+i]-L[b,6-i],load))
    events.sort()
    best = run = 0
    prev = -1
    for t,i,_,_,dx,ahead,load in events:
        run = (run+1 if prev!=i else 1) if dx>=.03 and ahead>=.03 and load>=100 else 0
        prev = i
        best = max(best,run)
    x,y = L[-1,:2]
    tail = L[-250:]
    balance = [min(tail[:,2]),max(tail[:,3]),max(tail[:,4])]
    full = len(L)==len(time) and min(L[:,2])>=.65
    stable = full and balance[0]>=.85 and balance[1]<=.2 and balance[2]<=8
    ok = stable and best>=4 and x>=.4 and max(abs(L[:,1]))<.1 and max(travel)<.05 and air<=.02 and not other
    a,b = round(start/dt),round(stop/dt)
    return dict(mode=mode,v=speed,lead=lead,passed=bool(ok),end=time[j],xy=[x,y],
        firstClip=first,marginDeg=np.degrees(margin),peakPointV=point,
        tailMinN=F[-250:].min() if full else None,maxY=max(abs(L[:,1])),
        minZ=min(L[:,2]),peakTilt=max(L[:,4]),other=other,air=air,
        slip=list(travel),peakSlip=slip.max(),peakN=F.max(),
        rmsNm=np.sqrt(L[:,13].mean()/27),peakNm=max(L[:,14]),clipTicks=clipped,
        walkV=(L[b,0]-L[a,0])/(stop-start) if full else None,
        afterStop=x-L[b,0] if full else None,tail=balance if full else None,
        spm=60*(len(events)-1)/(events[-1][0]-events[0][0]) if len(events)>1 and events[-1][0]>events[0][0] else None,
        alternating=best,land=events)

def compact(x):
    if isinstance(x,dict):
        return {k:compact(v) for k,v in x.items()}
    if isinstance(x,(list,tuple)):
        return [compact(v) for v in x]
    return round(float(x),6) if isinstance(x,(float,np.floating)) else x

if __name__=="__main__":
    xml = Path("research/body/player.xml").read_bytes()
    digest = hashlib.sha256(xml).hexdigest()
    assert digest=="d0c282edae60d2edfa4169c0e2fa3356195d9875582288bc151f8f1bfdd583e4"
    print('{"model":"'+digest+'","stop":'+str(round(stop,3))+',"trials":[')
    cases = [("stance",),("off",),("walk",),("walk",.48),("walk",.54),
             ("fresh",.45),("fresh",.45,1)]
    for k,args in enumerate(cases):
        row = json.dumps(compact(trial(*args)),separators=(",",":"),allow_nan=False)
        print(row+("," if k+1<len(cases) else ""))
    print("]}")
