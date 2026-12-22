"""Gate before testing: >=3/4 same backward pairs shift CoP rearward
and gain pitch impulse at all resolutions over 8 ms, both means improve.
Full gate: net fresh rescues, no lateral losses, quiet failures or extra
falls per panel/grip. Each shared stable push mean cost <=1.10x per panel.
"""
import pilot as p
from pilot import mj,np,body,recovery
from copy import copy
import sys

D=list(p.panel('D'))
def settle(t,g):
    m=body.make_model()
    m.geom_friction[:,0]=g/100
    d=body.reset(m)
    c=recovery.Recovery(m)
    for _ in range(t//2):
        mj.mj_step1(m,d)
        c.control(m,d)
        mj.mj_step2(m,d)
    assert c.start is None
    return m,d

def sense(d,feet):
    L=np.zeros((2,2))
    X=T=0.
    lo=1e6
    for i,c in enumerate(d.contact):
        if c.efc_address<0 or c.geom1!=0 or c.geom2 not in feet:
            continue
        w=np.empty(6)
        mj.mj_contactForce(m,d,i,w)
        F,J=w.reshape(2,3)@c.frame.reshape(3,3)
        k=c.geom2
        toe=(c.pos-d.geom_xpos[k])@d.geom_xmat[k,::3]>0
        L[feet.index(k),int(toe)]+=F[2]
        if F[2]>0:
            lo=min(lo,c.pos[0])
        X+=F[2]*c.pos[0]
        T+=(c.pos[2]-O[2])*F[0]+J[1]
    return L,X,T,lo

def pressure(c,d,L):
    if c.start is None or L.sum(1).min()<20:
        return
    v=d.subtree_linvel[c.root,0]
    extra=max(-.135*L[:,1].sum(),120*min(0,v+.02))
    if not extra:
        return
    e=d.subtree_com[c.root,0]-d.xpos[c.feet,0].mean()-.012
    u=np.clip(250*e+120*v+extra,-25,40)
    for i in c.hips:
        j=i+4
        kp,kd=m.actuator_user[j]
        pd=kp*(c.target[j]-d.qpos[7+j])-kd*d.qvel[6+j]
        d.ctrl[j]=np.clip(pd+u,*m.actuator_ctrlrange[j])

def run(base,case,test,full=False,n=1,tape=None):
    global m,O
    t,x,y,g=case
    m,d=map(copy,base)
    h=m.opt.timestep=.002/n
    feet=[m.geom(s+'_sole').id for s in ('left','right')]
    c=recovery.Recovery(m)
    O=np.zeros(3)
    L=sense(d,feet)[0]
    mj.mj_forward(m,d)
    O=d.subtree_com[1].copy()
    if y:
        b=np.zeros((1,m.nv))
        mj.mj_applyFT(m,d,[x,y,0],np.zeros(3),d.body('right_upper_arm').xpos,
                      m.body('chest').id,b[0])
        dv=b.copy()
        mj.mj_solveM(m,d,dv,b)
        d.qvel[:]+=dv[0]
        mj.mj_forward(m,d)
    start=np.r_[d.qpos,d.qvel].tobytes()
    cmd=[]
    fall=air=slip=eff=N=T=Z=X=0.
    ds=12
    ok=True
    end=2500 if full else 6*n
    for k in range(end+1):
        mj.mj_step1(m,d)
        if not fall and d.qpos[2]<.65:
            fall=2*k
        if k>=2250:
            ok &= (d.body('chest').xmat[8]>=np.cos(np.deg2rad(8)) and
                   d.qpos[2]>=.85 and np.linalg.norm(d.qvel[:3])<=.2)
        if k==end:
            break
        if tape is None:
            c.control(m,d)
            if test:
                pressure(c,d,L)
        else:
            d.ctrl[:]=tape[k//n]
        if not full:
            cmd.append(d.ctrl.copy())
            e=d.subtree_com[1,0]-d.xpos[c.feet,0].mean()-.012
            room=25+np.clip(250*e+120*d.subtree_linvel[1,0],-25,40)
        mj.mj_step2(m,d)
        if test or not full:
            L,a,b,lo=sense(d,feet)
        if full or k<4*n:
            eff+=d.actuator_force@d.actuator_force
            if not fall:
                v,_,xs=p.contacts(d,feet,g/100)
                slip+=1000*h*v
                air+=1000*h*(not xs)
        if not full:
            z=L.sum()
            if L.sum(1).min()<20:
                ds=min(ds,2*k/n)
            if k==n:
                sample=[1000*a/z,1000*lo,*L.flat,room]
            if k<4*n:
                N+=h*(O[0]*z-a)
                T+=h*b
                X+=a
                Z+=z
    if full:
        assert abs(d.time-t/1000-5)<1e-8 and np.isfinite(eff)
        return start,('F' if fall else 'S' if ok else 'M',slip,air,(eff/67500)**.5)
    return start,cmd,np.array([1000*X/Z,N,T,ds,slip,(eff/(108*n))**.5]),sample

def fmt(a,k=3):
    return ' '.join(f'{v:.{k}f}' for v in a)

def short():
    gate=[]
    starts={g:settle(712,g) for g in (85,40)}
    for i in range(22,32):
        case=D[i]
        base=starts[case[3]]
        s,b,u,w=run(base,case,0)
        q,c,v,_=run(base,case,1)
        assert s==q
        print(i,fmt(w,1),':',fmt(u),':',fmt(v))
        if i<26:
            dif=[v-u]
            for n in (4,16):
                a,_,r,_=run(base,case,0,n=n,tape=b)
                z,_,l,_=run(base,case,1,n=n,tape=c)
                assert a==z==s
                dif.append(l-r)
            gate.append([[-d[0],d[1]+d[2]] for d in dif])
            print('delta',fmt(np.array(dif)[:,:3].flat,5))
    G=np.array(gate)
    print('proceed',bool((G>0).all((1,2)).sum()>=3 and (G.mean(0)>0).all()))

def fresh():
    for g in (85,40):
        yield 468,0,0,g
        for t,y,a in [(468,31.6,7.4),(656,33.2,8.3)]:
            for x in (0,-a,a):
                for s in (-1,1):
                    yield t,x,s*y,g

def full():
    for name,cases in [('D',D[:32]+D[36:]),('F',list(fresh()))]:
        groups={}
        for i,case in enumerate(cases):
            t,x,y,g=case
            base=settle(t,g)
            pair=[run(base,case,j,True) for j in (0,1)]
            assert pair[0][0]==pair[1][0]
            if name=='D' and i in (22,25):
                assert pair==[run(settle(t,g),case,j,True) for j in (0,1)]
            (_, (a,*u)),(_, (b,*v))=pair
            typ='Q' if not y else 'L' if not x else 'B' if x<0 else 'F'
            if a!=b:
                print(name,i,*case,a,b,fmt(u,2),fmt(v,2))
            for key in [typ+str(g)]+(['all'] if y else []):
                groups.setdefault(key,[]).append([a=='S',b=='S',a=='F',b=='F',
                    a!='S' and b=='S',a=='S' and b!='S',*u,*v])
        for key,rows in groups.items():
            z=np.array(rows)
            print(name+key,len(z),*z[:,:6].sum(0).astype(int),fmt(z[:,6:].mean(0),2))
            if key=='all':
                w=z[z[:,0]*z[:,1]>0,6:]
                print('shared',len(w),fmt(w.mean(0),2))

if __name__=='__main__':
    (full if 'full' in sys.argv else short)()
