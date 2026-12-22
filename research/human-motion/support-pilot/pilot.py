"""Run from checkout root. Times and distances in ms and mm in output."""
import sys
from math import acos, atan2, degrees, hypot, sqrt
from pathlib import Path
import numpy as np
import mujoco as mj

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/'body'))
import body, evaluate, recovery


def panel(group):
    if group == 'D':
        for y,x,t in [(0,0,326),(17.3,0,414),(26.3,0,622),(31.3,0,476),
                      (38.3,0,548),(30.3,7.1,362),(32.3,-8.1,712),
                      (0,0,712),(32.3,0,712),(32.3,8.1,712)]:
            for g in (85,40):
                for s in ((-1,1) if y else (1,)):
                    yield t,x,s*y,g
        for y,t in evaluate.CASES[3:]:
            yield round(t*1000),0,y,85
    else:
        blocks = [(584,31.8,7.6)] if group=='V' else [(448,30.8,6.9),(638,33.8,8.6)]
        for g in (85,40):
            yield blocks[0][0],0,0,g
            for t,y,a in blocks:
                for x in (0,-a,a):
                    for s in (-1,1):
                        yield t,x,s*y,g


def contacts(d, feet, grip):
    load, travel, points = [0.,0.], [0.,0.], [[],[]]
    for c in d.contact:
        j = c.efc_address
        if j < 0 or c.geom1 != 0 or c.geom2 not in feet:
            continue
        assert c.dim >= 3 and abs(c.friction[0]-grip)<1e-9
        w = d.efc_force[j]
        if w > 0:
            i = feet.index(c.geom2)
            load[i] += w
            travel[i] += w*hypot(d.efc_vel[j+1],d.efc_vel[j+2])
            points[i].append(c.pos[0])
    xs, v = [], 0.
    for i in range(2):
        if load[i] >= 20:
            xs.extend(points[i])
            v += travel[i]/load[i]
    return v, load, xs


def run(case, cls, trace=False):
    t,x,y,g = case
    m = body.make_model()
    assert m.nu==27 and m.opt.timestep==.002 and m.geom('ground').id==0
    assert m.opt.cone==mj.mjtCone.mjCONE_ELLIPTIC
    m.geom_friction[:,0] = g/100
    d = mj.MjData(m)
    mj.mj_resetData(m,d)
    mj.mj_forward(m,d)
    assert np.array_equal(d.qpos,m.qpos0) and not d.qvel.any()
    p = cls(m)
    feet = [m.geom(side+'_sole').id for side in ('left','right')]
    chest = d.body('chest')
    effort = slip = air = 0.
    fall = None
    ok = True
    for k in range(-t//2,2501):
        if k==0:
            mj.mj_forward(m,d)
            start = d.qpos.tobytes()+d.qvel.tobytes()
            if y:
                b = np.zeros((1,m.nv))
                mj.mj_applyFT(m,d,[x,y,0],np.zeros(3),d.body('right_upper_arm').xpos,
                              chest.id,b[0])
                dv = np.empty_like(b)
                mj.mj_solveM(m,d,dv,b)
                d.qvel[:] += dv[0]
                mj.mj_forward(m,d)
        mj.mj_step1(m,d)
        if k>=0 and fall is None and d.qpos[2]<.65:
            fall = k*2
        if k>=2250:
            ok &= (degrees(acos(np.clip(chest.xmat[8],-1,1)))<=8 and
                   d.qpos[2]>=.85 and np.linalg.norm(d.qvel[:3])<=.2)
        if k==2500:
            break
        p.control(m,d)
        log = trace and -1<=k<=350
        if log:
            r = p.root
            cx,_,cz = d.subtree_com[r]
            vx = d.subtree_linvel[r,0]
            proj = cx+vx*sqrt(cz/9.81)
            u,_,z = chest.xmat[2::3]
            omega = np.empty(6)
            mj.mj_objectVelocity(m,d,mj.mjtObj.mjOBJ_BODY,chest.id,omega,0)
            wx,wy,wz = omega[:3]
            rate = wy-(wx*u+wz*z)*chest.xmat[5]/(u*u+z*z)
            a,b = [h+4 for h in p.hips]
            kp,kd = m.actuator_user[a]
            corr = d.ctrl[a]-kp*(p.target[a]-d.qpos[7+a])+kd*d.qvel[6+a]
            state = [degrees(atan2(u,z)),degrees(rate),*d.subtree_angmom[r],
                     1000*vx,1000*cx,1000*proj]
        mj.mj_step2(m,d)
        if k>=0:
            effort += d.actuator_force @ d.actuator_force
        if (k>=0 or log) and fall is None:
            v,load,xs = contacts(d,feet,g/100)
            if k>=0:
                slip += 2*v
                air += 2*(not xs)
            if log:
                edge = [min(xs)*1000,max(xs)*1000] if xs else [np.nan]*2
                print('T',2*k,*(round(float(n),3) for n in
                      [*state,*edge,*load,slip,corr,d.ctrl[a],d.ctrl[b]]))
    assert abs(d.time-5-t/1000)<1e-9 and np.isfinite(effort)
    return start, ('F'+str(fall) if fall is not None else 'S' if ok else 'M',
                   slip,air,sqrt(effort/67500))


def batch(group, cls):
    for i,c in enumerate(panel(group)):
        print('C',group+str(i),*c,flush=True)
        start,row = run(c,cls,group=='D' and c[0]==712)
        import hashlib
        print('R',hashlib.sha256(start).hexdigest(),*row,flush=True)
