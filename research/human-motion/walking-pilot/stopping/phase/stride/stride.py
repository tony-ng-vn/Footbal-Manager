import sys,json,types
from pathlib import Path
import numpy as np
base = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import scan
s = scan.s
p = s.p

def policy(m,d,v,lead,wait):
    env = dict(vars(p),stop=-1,n=None)
    gait = types.FunctionType(p.walker.__code__,env)(m,d,v,lead)
    h = s.tick(p.swing)
    def act(j,signal,previous):
        if signal:
            k,u = s.phase(j)
            env.update(stop=j*p.dt,n=k+1)
            if u>h:
                alpha = p.smooth((u-h)/(s.tick(p.T)-h))
                def plan(x0,speed,lead,count):
                    P,_,_,w = p.plan(x0,speed,lead,count)
                    t = p.time
                    for i in (count-1,count):
                        r = p.smooth((t-p.start-i*p.T)/p.swing)
                        P[:,21+6*((i+lead)%2)] -= (1-alpha)*p.T*speed*r
                    c = P[:,27]+w*(P[:,21]-P[:,27])
                    c += x0+.012*p.smooth(t/.9)
                    a = np.exp(-p.dt*np.sqrt(9.81/.97))
                    for i in range(len(t)-2,-1,-1):
                        c[i] += a*(c[i+1]-c[i])
                    for i in range(1,len(t)):
                        c[i] += a*(c[i-1]-c[i])
                    P[:,0] = c
                    V = np.gradient(P,p.dt,axis=0)
                    return P,V,np.gradient(V,p.dt,axis=0),w
                env.update(n=k+2,plan=plan)
        return next(gait)
    return act

def short(r):
    return [r[1],r[3],r[4],*r[10:13],r[-1]]

def main():
    assert __debug__
    s.check(base/"scan.json","52a6b6ac069acd941509f06a7585e089f889defa832c1e52114dceb7e82c9177")
    s.check(base.parent/"stop.py","9289e6b9b05f47c0450c33e336adccfee2b099e9fa8abbfc1862c7e1b6046c10")
    old = json.loads((base/"scan.json").read_text())
    cache = {(v,t):(n,a,b) for v,t,_,n,a,b in old["rows"]}
    rows = []
    for v in (45,30):
        ref,go = s.run(v/100,0,"go")
        assert p.compact(go) in old["refs"]
        for t in (1521,1791,1819,1820,1821,1836,1851,1859,1860,1861,1862,1866,1879,1880):
            def run(kind):
                r = s.run(v/100,0,kind,t,ref)
                assert r[5]==t+1
                return scan.pack(r)
            hit = (v,t) in cache
            if hit:
                n,a,b = cache[v,t]
                assert n==t+1
            else:
                a,b = run("now"),run("wait")
            orig = s.policy
            try:
                s.policy = policy
                c = run("stride")
            finally:
                s.policy = orig
            if s.phase(t)[1]<=s.tick(p.swing):
                assert a==c
            rows.append([v,t,int(hit),short(a),short(b),short(c)])
    print('{"row":"cm/s cue archivedPair now wait stride; lead0 equalStatesEach=cue+1",')
    print('"arm":"torqueDelay settleDelay dx_um clipTicks firstClip peak_cNm fail; 2ms ticks; empty passes","rows":[')
    print(",\n".join(map(scan.dump,rows)))
    print("]}")

if __name__=="__main__":
    main()
