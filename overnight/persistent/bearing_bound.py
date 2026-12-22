"""Continuous horizontal reaction for a translating hard stop, with positive turf slip."""
import math,json
from pathlib import Path
o=Path(__file__).resolve().parent
sources=list(map(Path,('src/physics/types.ts','src/small-match/turf.ts')))
text='\n'.join(p.read_text() for p in sources)
for word in ('MASS = 0.43','RADIUS = 0.11','GRAVITY = 9.81','DT = 1 / 120','friction: .55','K = 2 / 3','.5 * 1.225 * Math.PI * RADIUS ** 2 * .24 / MASS'):
    assert word in text
m,r,g,k,mu,h=.43,.11,9.81,2/3,.55,1/120
I=k*m*r*r
drag=.5*1.225*math.pi*r*r*.24
rows=json.loads((o/'bearing.json').read_text())
reports=[]
for U in (.2,1,4):
    fixed,spare=[q['trials'] for q in rows if q['U']==U and not q['delta'] and not q['gap']]
    Ft=m*mu*g
    Fd=drag*U*U
    F=Ft+Fd
    w=Ft*r*h/I
    finalSlip=U-r*w
    assert finalSlip>0
    K=.5*I*w*w
    work=U*F*h
    friction=-Ft*h*(U+finalSlip)/2
    air=-Fd*U*h
    assert abs(K-(work+friction+air))<1e-15
    # Check position, momentum, work and spin again by summing signed segments.
    worst=0
    for sign in (-1,1):
        for n in (1,2,4,8,16,32,64,128):
            x=spin=vary=impulse=0.
            for j in range(n):
                t=h/n
                prior=spin
                spin+=sign*Ft*r*t/I
                x+=t*sign*U
                impulse+=sign*F*t
                vary+=(F-Fd-Ft)*U*t+sign*Ft*r*(prior+spin)*t/2
                assert sign*(sign*U-r*spin)>0
                assert abs(x-sign*U*(j+1)*t)<1e-14
            worst=max(worst,abs(x-sign*U*h),abs(impulse-sign*F*h),abs(vary-K),abs(spin-sign*w))
    assert worst<1e-12
    assert all(not z.get('guard') and not z['groups'] for z in spare)
    assert [z['groups'] for z in fixed]==[0,1,3,7,15,24,24]
    assert all(x['peak']==0 for x in fixed)
    for z in fixed:
        assert bool(z.get('guard'))==(z['n']>=32)
        assert all(abs(a['t']-h*(i+1)/z['n'])<1e-16 for i,a in enumerate(z['loads']))
    q=fixed[0]
    reports.append(dict(U=U,normal_N=F,normal_Ns=F*h,rollingSlip_mps=finalSlip,spin_radps=w,
      drive_J=work,turf_J=friction,drag_J=air,dK_J=K,end_x_m=U*h,splitWorst=worst,
      frozen=dict(x=q['x'],v=q['vx'],impulse=q['firstPressure']['J'],overlap=-q['actual'],
        assumedGap=q['firstPressure']['corrected'],projectedGap=q['firstPressure']['after'])))
print(reports[1])
(o/'bearing-bound.json').write_text(json.dumps(reports,indent=2)+'\n')
