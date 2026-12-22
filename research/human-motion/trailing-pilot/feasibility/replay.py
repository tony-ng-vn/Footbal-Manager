from study import *
from pilot import TEST
rows = list(csv.DictReader((D/'rows.csv').open()))
for index in (6,7):
    _,y,x,ms = TEST[5]
    m = surface(.85)
    a,r = body.reset(m),Recovery(m)
    watch = Pulse((-.07,0,.35,.18))
    ground = m.geom('ground').id
    sole = {m.geom(t+'_sole').id:i for i,t in enumerate(('left','right'))}
    force = np.zeros(6)
    f = [0.,0.]
    z = np.zeros((4000,6))
    for i in range(-ms//2,4001):
        if i==0:
            push(m,a,y,x)
        mj.mj_step1(m,a)
        assert a.qpos[2]>=.65
        if i>=3750:
            assert stable(a,a.body('chest'))
        if i==4000:
            break
        r.control(m,a)
        if watch.down is None:
            watch.add(m,a,r,f,i)
        if i>=109:
            offset(m,a,r,i-109,grid[index])
        mj.mj_step2(m,a)
        f = [0.,0.]
        slip = 0.
        for l,c in enumerate(a.contact):
            g,h = c.geom
            if h==ground:
                g,h = h,g
            t = c.efc_address
            if g!=ground or h not in sole or t<0:
                continue
            mj.mj_contactForce(m,a,l,force)
            n = max(0.,force[0])
            f[sole[h]] += n
            slip += n*math.hypot(a.efc_vel[t+1],a.efc_vel[t+2])
        if i>=0:
            u = a.actuator_force
            z[i,:4] = (slip/sum(f) if sum(f) else 0,sum(f)<20,u@u/m.nu,f[1])
    print(index,watch.down*2,cost(z),cost(z[:656]))
    assert rows[6]['chosen' if index==6 else 'otherRescues'].endswith(cost(z[:656])+':'+cost(z))
