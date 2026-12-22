import math
from arrival import assess, report
def event(a,b,deviation=0,offset=0,phi=0,hz=25,r=1):
    def pair(v,t):
        x,y=[c*t for c in v]
        return (offset+x*math.cos(phi)-y*math.sin(phi),offset+x*math.sin(phi)+y*math.cos(phi))
    return {"clock":hz,"p":[pair(a,-i/hz) for i in range(hz+1)],
            "b":[pair(b,-i/hz) for i in range(hz+1)],"chord":tuple(x-offset for x in pair(b,1)),"gap":deviation,"length":9.2,"weight":r}
for hz in (20,25,120):
    for angle in (0,.6,2.4):
        r=assess(event((3,0),(-2.4,0),phi=angle,hz=hz,offset=3.7))
        assert r['kind']=='opposite' and r['loose'] and r['wider']
        assert abs(r['pace']-3)<1e-8 and abs(r['ball']-2.4)<1e-8
        assert abs(r['direction']-180)<1e-4 and r['chord_loose']
        assert assess(event((3,0),(0,4),phi=angle,hz=hz))['kind']=='oblique'
        assert assess(event((3,0),(2.4,0),phi=angle,hz=hz))['kind']=='following'
        assert assess(event((.2,0),(2.4,0),phi=angle,hz=hz))['kind']=='slow'
        assert not assess(event((3,0),(-7.5,0),phi=angle,hz=hz))['loose']
        assert assess(event((3,0),(-6.5,0),phi=angle,hz=hz))['wider']
z=event((3,0),(-2.4,0))
z['b'][10]=[math.nan,0]
assert assess(z)['invalid']=='missing'
assert assess(event((3,0),(-2.4,0),deviation=2.01))['invalid']=='distance'
assert assess(event((8,0),(-41,0)))['invalid']=='speed'
w=event((3,0),(-2.4,0))
w['p']=w['p'][:10]
assert assess(w)['invalid']=='short'
u=[event((.2,1.5),(-2.4,0)), event((3,0),(-2.4,0)), z]
s=report(u)
assert s['main']['used']==2 and s['main']['loose']==1 and s['strict']['used']==2 and s['short']['used']==2
assert s['main']['constant_ball_steps']==2
print('arrival controls passed')
