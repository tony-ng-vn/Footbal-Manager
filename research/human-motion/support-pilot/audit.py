"""Pitch about fixed pre-shove COM. SI. Run beside pilot.py."""
from pilot import body, recovery, mj, np
from copy import copy

mx=np.zeros(15)
def check(i,x):
    mx[i]=max(mx[i],np.max(np.abs(x)))

def cross(r,f):
    return r[2]*f[0]-r[0]*f[2]

def settle(g):
    m=body.make_model()
    m.geom_friction[:,0]=g/100
    d=body.reset(m)
    p=recovery.Recovery(m)
    for _ in range(356):
        mj.mj_step1(m,d)
        p.control(m,d)
        mj.mj_step2(m,d)
    assert p.start is None
    return m,d

def trial(base,x,y,n=1,tape=None,air=False):
    m,d=map(copy,base)
    h=m.opt.timestep=.002/n
    if air:
        d.qpos[2]+=1
    p=recovery.Recovery(m)
    aux=mj.MjData(m)
    mj.mj_forward(m,d)
    O=d.subtree_com[1].copy()
    mass=m.body_subtreemass[1]
    def H(a):
        mj.mj_subtreeVel(m,a)
        return a.subtree_angmom[1,1]+cross(a.subtree_com[1]-O,mass*a.subtree_linvel[1])
    def links():
        s=0.
        v=np.empty(6)
        for i in range(1,m.nbody):
            mj.mj_objectVelocity(m,d,mj.mjtObj.mjOBJ_BODY,i,v,0)
            R=d.ximat[i].reshape(3,3)
            s+=(R@(m.body_inertia[i]*(R.T@v[:3])))[1]
            s+=cross(d.xipos[i]-O,m.body_mass[i]*v[3:])
        return s
    pre=H(d)
    check(0,pre-links())
    f=np.array([x,y,0.])
    point=d.body('right_upper_arm').xpos
    shove=cross(point-O,f)
    if y:
        b=np.zeros((1,m.nv))
        mj.mj_applyFT(m,d,f,np.zeros(3),point,m.body('chest').id,b[0])
        dv=b.copy()
        mj.mj_solveM(m,d,dv,b)
        d.qvel[:]+=dv[0]
        mj.mj_forward(m,d)
    post=H(d)
    check(1,post-pre-shove)
    start=np.r_[d.qpos,d.qvel]
    log,cmd=[],[]
    for k in range(5*n+1):
        mj.mj_step1(m,d)
        A=H(d)
        check(0,A-links())
        if k:
            log.append([N,T,G,A-last,U,B,I,A-last-N-T-G-U+B-I])
        if k==5*n:
            break
        if tape is None:
            p.control(m,d)
        else:
            d.ctrl[:]=tape[k//n]
        cmd.append(d.ctrl.copy())
        v=d.qvel.copy()
        q=d.qpos.copy()
        last=A
        R=d.xmat[1].reshape(3,3).copy()
        r=d.xpos[1]-O
        def P(a):
            return (R@a[3:6])[1]+cross(r,a[:3])
        def M(a):
            z=np.empty(m.nv)
            mj.mj_mulM(m,d,z,a)
            return z
        check(2,P(M(v))-A)
        G=h*cross(d.subtree_com[1]-O,mass*m.opt.gravity)
        mj.mj_step2(m,d)
        N=T=0.
        assert not (d.qfrc_applied.any() or d.xfrc_applied.any())
        assert not air or not d.ncon
        for i,c in enumerate(d.contact):
            if c.efc_address<0:
                continue
            assert c.geom1==m.geom('ground').id
            w=np.empty(6)
            mj.mj_contactForce(m,d,i,w)
            F,L=w.reshape(2,3)@c.frame.reshape(3,3)
            a=c.pos-O
            N-=h*a[0]*F[2]
            T+=h*(a[2]*F[0]+L[1])
            check(3,L)
        check(4,h*P(d.qfrc_constraint)-N-T)
        check(5,P(d.qfrc_actuator+d.qfrc_passive))
        dv=d.qvel-v
        err=M(dv-h*d.qacc)
        check(6,err+h*m.dof_damping*dv)
        check(7,P(m.dof_armature*dv))
        I=P(err)
        check(13,err)
        check(14,h*P(M(d.qacc)+d.qfrc_bias)-N-T)
        B=h*P(d.qfrc_bias)+G
        # Independently evaluate H(q+integrated drift,w) at fixed w.
        def drift(w,t):
            aux.qpos[:]=q
            mj.mj_integratePos(m,aux.qpos,w,t)
            aux.qvel[:]=w
            mj.mj_kinematics(m,aux)
            mj.mj_comPos(m,aux)
            mj.mj_comVel(m,aux)
            return H(aux)
        e=1e-7
        check(8,h*(drift(v,e)-drift(v,-e))/(2*e)-B)
        U=drift(d.qvel,h)-drift(d.qvel,0)
        check(9,drift(d.qvel,0)-A-P(M(dv)))
    a=np.cumsum(log,axis=0)
    check(10,a[:,6])
    check(11,a[:,7])
    check(12,a[:,6]+a[:,7])
    return a,cmd,start,shove

def fmt(a):
    return ' '.join('%.5f'%v for v in a)

def report(name,x,y,ms,tape=None,air=False):
    a,t,s,j=trial(base,x,y,tape=tape,air=air)
    z=a[ms//2-1]
    print(name,ms,fmt([j,*z[:6],z[3]-sum(z[:3])]))
    if x:
        print('8ms',end='')
        for n in (1,2,4,16):
            if n>1:
                a,_,u,_=trial(base,x,y,n,t,air)
                assert np.array_equal(s,u)
            z=a[4*n-1]
            print(' /',fmt([sum(z[:3]),z[3]-sum(z[:3])]),end='')
        print(' NT',fmt(z[:2]))
    return t

print('case ms shove N T G dH U B residual')
for g in (85,40):
    base=settle(g)
    for key,x,Y in [('B',-8.1,32.3),('L',0,32.3),('Q',0,0)]:
        for y in ((-Y,Y) if Y else (0,)):
            name=key+('+' if y>0 else '-' if y else '')+str(g)
            ms=(10 if name=='B-85' else 8) if x else (6 if g==85 else 4) if y else 8
            t=report(name,x,y,ms)
            if name in ('B+85','Q85'):
                report('air'+name,x,y,8,t,True)
print('max',' '.join('%.2g'%v for v in mx))
