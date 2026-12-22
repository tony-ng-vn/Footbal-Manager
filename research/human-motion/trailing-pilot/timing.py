"""Wall time per call on one calibration replay, no scoring."""
from time import perf_counter_ns as clock
from pilot import CAL, GRID, Pulse, Recovery, body, mj, np, push, surface

m = surface(.85)
_, y, x, ms = CAL[2]
ground = m.geom('ground').id
soles = {m.geom(side+'_sole').id:j for j,side in enumerate(('left','right'))}
force = np.zeros(6)
samples = {key: [] for key in ('idle','gate','capture','active','loads')}


def loads(a):
    f = [0.,0.]
    for j,c in enumerate(a.contact):
        g,h = c.geom
        if h == ground:
            g,h = h,g
        if g == ground and h in soles and c.efc_address >= 0:
            mj.mj_contactForce(m,a,j,force)
            f[soles[h]] += max(0.,force[0])
    return f


for _ in range(8):
    a = body.reset(m)
    r = Recovery(m)
    p = Pulse(GRID[7])
    f = [0.,0.]
    for i in range(-ms//2,4000):
        if i == 0:
            push(m,a,y,x)
        mj.mj_step1(m,a)
        if a.qpos[2] < .65:
            break
        r.control(m,a)
        key = 'idle'
        if r.start is not None and p.gate is None:
            key = 'gate'
        elif p.gate is not None and 0 < i-p.gate < 390:
            key = 'active'
        t = clock()
        p.add(m,a,r,f,i)
        dt = clock()-t
        samples[key].append(dt)
        if key == 'gate' and p.down is not None and i-p.down <= 80:
            samples['capture'].append(dt)
        mj.mj_step2(m,a)
        t = clock()
        f = loads(a)
        samples['loads'].append(clock()-t)

print('phase count median_us p95_us')
for key,values in samples.items():
    print(key,len(values),*np.round(np.percentile(values,[50,95])/1000,3))
