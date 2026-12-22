"""One-dimensional reference for a finite-time sequence of inelastic impacts. No simulation imports."""
from decimal import Decimal as D,getcontext
from pathlib import Path
import json,sys,collections,hashlib
getcontext().prec=110
M=D('2.5'); m=D('0.43'); e=D('.31'); horizon=D(1)/120
P=Path(__file__).resolve().parent
def initial(speed,ratio,gap,mirror):
    v=[speed,-ratio*speed,-speed]
    # Subtract centres at mutually touching configuration, giving adjacent gaps.
    x=[D(0),D(0),gap]
    if mirror:return [-u for u in reversed(x)],[-u for u in reversed(v)]
    return x,v
def direct(speed,ratio,gap,e=e,M=M,mirror=False,n=48):
    x,v=initial(speed,ratio,gap,mirror)
    weights=[M,m,M]
    momentum=lambda: sum(a*b for a,b in zip(weights,v))
    energy=lambda:sum(a*b*b/2 for a,b in zip(weights,v))
    E=energy();p=momentum()
    t=D(0);rows=[]
    for event in range(n):
        options=[]
        for a in range(2):
            u=v[a]-v[a+1]
            if u>0:
                assert x[a]<=x[a+1]
                options.append(((x[a+1]-x[a])/u,a))
        if not options:break
        dt,a=min(options);b=a+1
        t+=dt;x=[a0+b0*dt for a0,b0 in zip(x,v)]
        c=v[a]-v[b]
        impulse=c*(1+e)/(1/weights[a]+1/weights[b])
        v[a]-=impulse/weights[a];v[b]+=impulse/weights[b]
        assert abs(momentum()-p)<D('1e-90')
        assert energy()<=E+D('1e-90')
        E=energy()
        assert abs((v[b]-v[a])-e*c)<D('1e-90')
        rows.append((t,c,dt,impulse,E,v[1]))
    return rows
def relative(speed,ratio,gap,e=e,M=M,n=120):
    q=(1+e)/(1+m/M)
    c0=(1+ratio)*speed
    c1=(1-ratio)*speed+q*c0
    disc=q*q-4*e
    limit=None
    if disc>=0:
        small=(q-disc.sqrt())/2
        if c1>small*c0:limit=gap/(c1-small*c0)
    a,b=c0,c1;prev=gap
    t=D(0);values=[(t,c0)]
    for _ in range(n-1):
        if b<=0:break
        duration=prev/b;t+=duration
        values.append((t,b));prev=e*a*duration
        a,b=b,q*b-e*a
    return values,limit
def trial(v=4,r='1.5',g='30',cor=e,foot=M):
    p=(D(str(v)),D(str(r)),D(str(g))/1000,D(cor),D(foot))
    a=direct(*p)
    b=direct(*p,mirror=True)
    c,limit=relative(*p,n=220)
    assert len(a)==len(b)==min(48,len(c))
    err=max(abs(ia[0]-ic[0]) for ia,ic in zip(a,c))
    assert err<D('1e-24')
    assert all(abs(u[0]-v[0])<D('1e-24') and abs(u[5]+v[5])<D('1e-24') for u,v in zip(a,b))
    if limit!=None:
        assert c[-1][0]<=limit+D('1e-55')
    return dict(finite_count=len(c) if limit==None and len(c)<220 else None,
                inside=sum(t<=horizon for t,s in c) if limit==None or limit>horizon else "collapse",
                maximum_time_error_s=float(err),limit_ms=None if limit==None else float(limit*1000),
                contact25_ms=float(c[24][0]*1000) if len(c)>24 else None),a
def main():
    k=1+m/M;crit=(k-(k*k-1).sqrt())**2
    src=P.parent/'compression/caller/pressure-both.json'
    raw=json.loads(src.read_bytes())
    data=raw['detail']['two']
    assert (data['ratio'],data['speed'],data['gapMM'])==(1.5,4,30)
    controls={};s,events=trial()
    for name,changes in [('equalMass',{'foot':m}),('elastic',{'cor':'1'}),('justAbove',{'cor':'0.315'}),('below',{'cor':'0.30'}),('faster',{'v':8}),('largerGap',{'g':'60'}),('fasterBall',{'r':'2.5'}),('fasterRightRelative',{'r':'0.5'})]:
        controls[name]=trial(**changes)[0]
    actual=[dict(ordinal=i+1,predicted_ms=float(a[0]*1000),actual_ms=b['u']*1000/120,predicted_closing_mps=float(a[1]),actual_closing_mps=-b['h'][0]['u0'],delta_us=(float(a[0])-b['u']/120)*1e6) for i,(a,b) in enumerate(zip(events,data['trace']))]
    outcomes=[]
    for r in raw['rows']:
        if r['style']!='two':continue
        calc,direct_events=trial(r['speed'],r['ratio'],r['gapMM'])
        over=bool(calc['contact25_ms'] and calc['contact25_ms']<=1000/120)
        outcomes.append(dict(speed=r['speed'],ratio=r['ratio'],gapMM=r['gapMM'],guard=bool(r.get('fault')),predicted_guard=over,collapse=calc['inside']=="collapse",ideal=calc,groups=r['groups']))
    assert len(outcomes)==60 and len(actual)==24
    cross=collections.Counter((r['predicted_guard'],r['guard']) for r in outcomes)
    cm=-m*6/(2*M+m)
    ret=dict(source=hashlib.sha256(src.read_bytes()).hexdigest(),critical_restitution=float(crit),example=s,limiting_speed=float(cm),controls=controls,trace=actual,ideal_vs_guard={str(k):v for k,v in cross.items()},grid=outcomes)
    if len(sys.argv)>1:
        with Path(sys.argv[1]).open("x") as f:json.dump(ret,f,indent=2)
    print('critical',float(crit),'limit',s,'cm',float(cm),'examples',actual[-1],'grid',cross)
    print([(k,v['inside'],v['finite_count'],v['limit_ms']) for k,v in controls.items()])
if __name__=="__main__":main()
