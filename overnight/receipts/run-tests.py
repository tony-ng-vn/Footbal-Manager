from runline import measure,summarize
from math import pi,cos,sin
for angle in (0,pi/3,-pi/5,pi):
    u=complex(cos(angle),sin(angle))
    d=2+3j
    a,b,c,e,f=[d+x*u for x in [0,8,1.6,3.2,2.1]]
    r=measure(a,b,c,e,f,f+1.6*u)
    assert r['start']=='with' and r['end']=='with' and abs(r['lead']-4.8)<1e-7
    f=measure(a,b,c,e,e,e-1.6*u)
    assert f['end']=='against' and f['start']=='with'
    k=measure(a,b,c,c,e,e+.5j*u)
    assert k['start']=='slow' and k['end']=='across'
    g=measure(a,b,c,b+1.3*u,e,e+1.5j*u)
    s=summarize([r,f,k,g])
    assert s['count']==4 and s['gain1']==3 and s['back1']==1 and s['back2']==0 and s['changes']['with']['against']==1
print('Line and sign controls passed.')
