"""Development only. Compare first continuous double support, no tuning."""
from pilot import body, recovery, mj, np
from math import atan2, degrees

def run(x,y,g,test):
    m=body.make_model()
    m.geom_friction[:,0]=g/100
    d=mj.MjData(m)
    mj.mj_resetData(m,d)
    mj.mj_forward(m,d)
    p=recovery.Recovery(m)
    j=m.joint('trunk_pitch').id-1
    feet=[m.geom(s+'_sole').id for s in ('left','right')]
    a=np.array(p.hips)+4
    kp,kd=m.actuator_user.T
    prev=False
    rows=[]
    for t in range(-712,352,2):
        if t==0:
            mj.mj_forward(m,d)
            start=np.r_[d.qpos,d.qvel]
            if y:
                b=np.zeros((1,m.nv))
                mj.mj_applyFT(m,d,[x,y,0],np.zeros(3),d.body('right_upper_arm').xpos,
                              m.body('chest').id,b[0])
                dv=np.empty_like(b)
                mj.mj_solveM(m,d,dv,b)
                d.qvel[:]+=dv[0]
                mj.mj_forward(m,d)
        mj.mj_step1(m,d)
        p.control(m,d)
        w=d.qvel[6+j]
        before=d.ctrl[j]
        if test and prev and p.start is not None:
            extra=np.clip(-12*(w-np.clip(w,-.1,.1)),-20,20)
            d.ctrl[j]=np.clip(before+extra,*m.actuator_ctrlrange[j])
        C=d.subtree_com[p.root].copy()
        H=d.subtree_angmom[p.root,1]
        e=C[0]-d.xpos[p.feet,0].mean()-.012
        raw=250*e+120*d.subtree_linvel[p.root,0]
        bal=np.clip(raw,-25,40) if p.start is not None else 0
        pd=kp[a]*(p.target[a]-d.qpos[7+a])-kd[a]*d.qvel[6+a]
        u,v,z=d.body('chest').xmat[2::3]
        om=np.empty(6)
        mj.mj_objectVelocity(m,d,mj.mjtObj.mjOBJ_BODY,m.body('chest').id,om,0)
        rate=degrees(om[1]-v*(om[0]*u+om[2]*z)/(u*u+z*z))
        mj.mj_step2(m,d)
        tau=d.actuator_force[a]
        assert np.allclose(tau,np.clip(pd+bal,*m.actuator_ctrlrange[a].T))
        assert abs(d.actuator_force[j]-d.ctrl[j])<1e-8
        # step2 leaves the solve's contact and geom frames in place.
        loads=np.zeros((2,2))
        F=np.zeros(3)
        N=T=0.
        for i,c in enumerate(d.contact):
            if c.efc_address<0 or c.geom1!=0:
                continue
            f=np.empty(6)
            mj.mj_contactForce(m,d,i,f)
            assert c.dim==3
            fx,fy,fz=c.frame.reshape(3,3).T@f[:3]
            F+=[fx,fy,fz]
            rx,_,rz=c.pos-C
            N-=rx*fz
            T+=rz*fx
            k=c.geom2
            toe=(c.pos-d.geom_xpos[k])@d.geom_xmat[k,::3]>0
            loads[feet.index(k),int(toe)]+=fz
        prev=loads.sum(1).min()>=20
        if t>=0:
            rows.append([H,N,T,w,rate,degrees(atan2(u,z)),d.ctrl[j]-before,
                         raw,bal,*pd,*tau,*F,*loads.flat])
    return start,np.array(rows)

def events(r):
    def first(mask):
        return str(2*np.argmax(mask)) if mask.any() else '-'
    out=[first(abs(r[:,4])>=5)]
    for k in (16,18):
        heel,toe=r[:,k:k+2].T
        on=heel+toe>=20
        out.append('/'.join(map(first,[on&(toe<1),on&(heel<1),~on])))
    return ' '.join(out)

def end(r):
    L,R=r[:,16:18].sum(1),r[:,18:].sum(1)
    return int(np.flatnonzero(np.r_[np.minimum(L,R)<20,True])[0].clip(max=175))

def fmt(v,n=2):
    return ' '.join(f'{x:.{n}f}' for x in v)

for x,Y,label in [(-8.1,32.3,'B'),(0,32.3,'L'),(0,0,'Q')]:
    for g in (85,40):
        for y in ((-Y,Y) if Y else (0,)):
            key=label+('+' if y>0 else '-' if y else '')+str(g)
            s,b=run(x,y,g,False)
            q,c=run(x,y,g,True)
            assert np.array_equal(s,q)
            n,m=end(b),end(c)
            h=min(n,m)
            if label=="B":
                for i in (1,2,3):
                    assert i<h
                    print(key,2*i,*(fmt(r[i,[3,4,0,6]],3) for r in (b,c)))
            print(key,events(b),2*n,2*m)
            for r,k in ((b,n),(c,m)):
                J=r[:k,1:3].sum(0)*.002
                dh=r[k,0]-r[0,0]
                print(fmt([*J,dh,dh-J.sum()],4),fmt([*r[h,[3,4,0]],max(abs(r[:h,6]))],3))
            if key=='B+85':
                for i in (0,1,2,h,50,175):
                    print('@',2*i,fmt(b[i,[5,4,0,1,2,*range(7,20)]]))
            if key=='B+40':
                print('@200',fmt(b[100,7:16]))
