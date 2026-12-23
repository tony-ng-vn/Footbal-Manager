"""Standalone SI checks from the archived poses and the candidate impulse receipts.
No JavaScript dependencies. Dry, no wind, 120 Hz, z measured at the bottom.
Calls take the history and an output filename. All failures are fatal.
"""
import os, sys, gzip, json, math
from pathlib import Path
from collections import defaultdict, Counter
P=Path(os.environ['P'])
R=.11
M=.43
F=2.5
I=2*M*R*R/3
G=9.81
T=1/120
A=.5*1.225*math.pi*R*R/M
Z=(0.,0.,0.)
U=(0.,0.,1.)
worst=defaultdict(float)
count=Counter()
def check(k,e,limit=1e-8):
    assert math.isfinite(e) and abs(e)<=limit,(k,e,limit)
    worst[k]=max(worst[k],abs(e))
def dot(x,y):return sum(a*b for a,b in zip(x,y))
def cross(x,y):
    a,b,c=x
    d,e,f=y
    return b*f-c*e,c*d-a*f,a*e-b*d
def v(x):return x['x'],x['y'],x['z']
def ball(b):return tuple(v(b[s]) for s in ['position','velocity','spin'])
def add(x,y,t=1.):return tuple(a+t*b for a,b in zip(x,y))
def sc(x,t):return tuple(t*a for a in x)
def mag(x):return math.hypot(*x)
def delta(x,y):return math.dist(x,y)
def energy(b):return .5*(M*dot(b[1],b[1])+I*dot(b[2],b[2]))
def mech(b):return M*G*b[0][2]+energy(b)
def centre(b):return add(b[0],U,R)
def ground(b):return b[0][2]==0 and b[1][2]==0
def advance(b,h):
    # Integrate only to the next event. No normal or shoe impulse here.
    p,u,w=b
    if ground(b):
        x,y,z=sc(u,1/(1+.24*A*mag(u)*h))
        l,m,n=w
        a=x-R*m
        c=y+R*l
        d=math.hypot(a,c)
        j=min(.55*G*h,.4*d)
        ax,ay=(-a*j/d,-c*j/d) if d else (0,0)
        x+=ax
        y+=ay
        l+=1.5*ay/R
        m-=1.5*ax/R
        tr=h-j/(.55*G) if j<.55*G*h else 0.
        if tr>0:
            s=math.hypot(x,y)
            q=max(0,1-1.05*tr/s) if s else 0
            x*=q
            y*=q
            l,m=-y/R,x/R
        n*=math.exp(-2.4*h)
        a=(x,y,0)
        spin=(l,m,n if abs(n)>=.001 else 0)
    else:
        lift=cross(w,u)
        b0=A*min(.8*R,.28*dot(u,u)/(mag(lift) or 1))
        acc=add(add(sc(lift,b0),u,-.24*A*mag(u)),U,-G)
        a=add(u,acc,h)
        spin=sc(w,math.exp(-.12*h))
    return add(p,add(a,u),h*.5),a,spin
def markers(row,k):
    def poses(j):
        f=row['frames'][j]
        return f.get('poses') or [f]
    ans={}
    for x,y in zip(poses(k),poses(k+1)):
        tag=x.get('id') or row['player']
        for i,side in enumerate(['Left','Right']):
            for part in ['toe','heel']:
                a=v(x['boots'][i][part])
                z=v(y['boots'][i][part])
                ans['/'.join([tag,side,part])]=a,sc(add(z,a,-1),1/T)
    return ans
def gap(b,m,t):
    return delta(centre(b),add(m[0],m[1],t))-.165
def contact(e,pts,dt,horizon=1.):
    assert e['outgoing'] and not e['fault']
    count['events']+=1
    b=ball(e['incident'])
    out=ball(e['outgoing'])
    check('noTransport',delta(b[0],out[0]))
    assert e['labels']==list(pts)
    cs=e['contacts']
    labels=[c['name'] for c in cs]
    assert (b[0][2]==0)==('pitch' in labels)
    for (name,m),d in zip(pts.items(),e['gaps']):
        g=gap(b,m,dt)
        check('allGaps',d-g)
        if name in labels:check('hitDistance',g)
        else:assert g>=-1e-11
    C={}
    for c in cs:
        name=c['name']
        if name=='pitch':
            assert c['friction']==.55
            check('pitchHeight',b[0][2])
            check('pitchE',c['restitution']-(.60 if .60*c['approach']>=.45 else 0))
            if c.get('induced'):count['induced']+=1
            axis,shoe=U,Z
        else:
            count['shoe']+=1
            assert c['friction']==.45 and c['restitution']==.65
            p,shoe=pts[name]
            axis=sc(add(centre(b),add(p,shoe,dt),-1),1/.165)
            assert dot(add(shoe,b[1],-1),axis)>0
        check('normal',delta(v(c['normal']),axis))
        check('velocity',delta(v(c['velocity']),shoe))
        check('arm',delta(v(c['arm']),sc(axis,-R)))
        C[name]=[axis,shoe,shoe,Z]
    # Rebuild the states at each boundary in parallel from vector sums.
    vel,w=b[1:]
    work=drive=bound=0.
    pressure=['bearing','bearingInduced','recovery','reaction','reactionInduced']
    steps=['compression','release','second:compression','second:release','support','supportInduced']+pressure
    for stage in steps:
        phase=stage.split(':')[-1]
        active=[c for c in cs if phase in c and (phase not in ('compression','release') or
            bool(c.get('induced'))==stage.startswith('second:'))]
        if phase=='bearing':
            for c in cs:
                name=c['name']
                n,q,u,j=C[name]
                check('freeRate',dot(add(vel,u,-1),n)-c['freeRate'])
                check('freeSign',min(0,dot(add(vel,u,-1),n)))
                check('resetRate',dot(add(vel,q,-1),n)-c['resetRate'])
                check('reaction',delta(v(c['free']),u))
                check('recoilSum',delta(v(c['impulse']),j))
                if name!='pitch':
                    reset=.5*F*(dot(q,q)-dot(u,u))
                    impulses=[v(c[k]['impulse']) for k in pressure if k in c]
                    extra=sum(dot(q,h) for h in impulses)
                    cost=max(0,reset)+sum(max(0,dot(q,h)) for h in impulses)
                    check('pressureImpulse',sum(map(mag,impulses))-c['pressure'])
                    check('cost',cost-c['required'])
                    check('resetWork',reset-c['reset'])
                    check('pressureWork',extra-c['extra'])
                    check('workCeiling',max(0,cost-.5*F*dot(q,q)))
                    check('pressureCeiling',max(0,c['pressure']-F*mag(q)))
                    if c['pressure']>1e-9:count['bearing']+=1
                    if c['resetRate']<-1e-9:count['heldClosing']+=1
                    drive+=reset+extra
                    bound+=dot(q,j)+extra
                C[name][2]=q
        pv,pw=vel,w
        initial={}
        for c in active:
            name=c['name']
            n,q,u,j=C[name]
            initial[name]=u
            impulse=v(c[phase]['impulse'])
            vel=add(vel,impulse,1/M)
            w=add(w,cross(sc(n,-R),impulse),1/I)
            if name!='pitch' and phase not in pressure:C[name][2]=add(u,impulse,-1/F)
            C[name][3]=add(j,impulse)
        for c in active:
            p=c[phase]
            name=c['name']
            n,q,u,j=C[name]
            impulse=v(p['impulse'])
            arm=sc(n,-R)
            before=add(add(pv,cross(pw,arm)),initial[name],-1)
            after=add(add(vel,cross(w,arm)),u,-1)
            mean=sc(add(before,after),.5)
            load=dot(impulse,n)
            shear=add(impulse,n,-load)
            check('load',load-p['load'])
            check('grip',mag(shear)-p['grip'])
            check('gripCeiling',max(0,mag(shear)-p['limit']))
            check('cone',max(0,mag(shear)-c['friction']*load,-load))
            check('before',dot(before,n)-p['before'])
            check('after',dot(after,n)-p['after'])
            check('outward',min(0,dot(after,n)))
            nw=load*dot(n,mean)
            tw=dot(shear,mean)
            check('normalWork',nw-p['normalWork'])
            check('gripWork',tw-p['frictionWork'])
            check('gripPassive',max(0,tw))
            if phase=='compression':
                check('approach',dot(before,n)+c['approach'])
            if phase in ['release','recovery']:
                sources=['compression'] if phase=='release' else ['bearing','bearingInduced']
                available=0
                for k in sources:
                    if k not in c:continue
                    h=c[k]
                    mult=.65 if name!='pitch' else .60 if -.60*h['before']>=.45 else 0
                    if h['before']<0:available+=max(0,-h['normalWork'])*mult**2
                check('recoveryBudget',p['budget']-available)
                check('restoredWork',max(0,nw-available))
                if available>1e-10:check('restitution',nw-available)
            else:
                check('compressionPassive',max(0,nw))
                if load>1e-8:check('compressionRest',dot(n,after))
            work+=tw+nw
    check('momentum',M*delta(vel,out[1]))
    check('spinMomentum',I*delta(w,out[2]))
    check('motor',drive-e['motorWork'])
    check('boundary',bound-e['boundaryWork'])
    check('allWork',energy(out)-energy(b)-drive-work)
    check('passive',max(work,0))
    sample=None
    for c in cs:
        name=c['name']
        n,q,u,j=C[name]
        check('totalImpulse',delta(j,v(c['totalImpulse'])))
        rate=dot(add(out[1],q,-1),n)
        check('immediateRate',rate-c['prescribed'])
        check('immediateSign',min(0,rate))
        if name=='pitch': continue
        m=pts[name]
        speeds=[]
        for h in [1e-9,1e-6]:
            if h>horizon:
                count['derivativeBeyondPiece']+=1
                speeds.append(None)
                continue
            assert dt+h<=T
            speeds.append((gap(advance(out,h),m,dt+h)-gap(out,m,dt))/h)
        if speeds[0] is not None:check('oneNsDerivative',speeds[0]-rate,2e-6)
        if speeds[1] is not None:check('oneUsClosing',min(0,speeds[1]))
        sample=dict(k=e['k'],t=e['time'],name=name,rate=rate,ns=speeds[0],us=speeds[1],free=c['freeRate'],resetRate=c['resetRate'],
                    compression=c['compression']['load'],restitution=c.get('release',{}).get('load',0),extra=c['pressure'],
                    resetJ=c['reset'],extraJ=c['extra'],workJ=work,ballJ=energy(out)-energy(b),motorJ=drive,boundaryJ=bound,
                    fraction=c['required']/c['allowance'] if c['allowance'] else None,
                    paidReturn=c.get('recovery',{}).get('load',0),
                    height=b[0][2],vz=out[1][2],maxGapToNext=None)
        if rate<=1e-9:count['neutral']+=1
    return sample
def read(name):
    with gzip.open(P/name,'rt') as f:yield from map(json.loads,f)
def main():
    records=json.load(gzip.open(sys.argv[1]))['records']
    inputs=[]
    for x in ['timing/frozen/segments','timing/frozen/edge-segments','encounter/replay/residual-9868816']:
        inputs.extend(read(x+'.jsonl.gz'))
    assert len(records)==len(inputs)==51
    reports=[]
    for row,r in zip(inputs,records):
        assert not r['stop']
        assert r['id']==(row.get('name') or '/'.join([str(row['key']),row['arm'],row['side']]))
        b=ball(row['frames'][0]['ball'])
        start=mech(b)
        eventIndex=0
        shoe=[]
        supported=motion=perturb=impact=0.
        for k in range(len(row['frames'])-1):
            if 'intervention' in row and row['intervention'] and k==row['intervention']['tick']*6:
                dv=row['intervention']['dv']
                y=b[0],add(b[1],(0,dv,0)),add(b[2],(-dv/R,0,0))
                perturb+=mech(y)-mech(b)
                b=y
            prev=0.
            pts=markers(row,k)
            events=[]
            while eventIndex<len(r['events']) and r['events'][eventIndex]['k']==k:
                e=r['events'][eventIndex]
                eventIndex+=1
                events.append(e)
            for e in [*events,None]:
                at=T*e['fraction'] if e else T
                h=at-prev
                assert h>=-1e-15
                if e:check('clock',k*T+at-e['time'])
                if ground(b):supported+=M*G*h
                end=advance(b,h)
                if shoe:
                    latest=shoe[-1]
                    m=pts[latest['name']]
                    for d in [0,h/4,h*.5,h*.75,h]:
                        g=gap(advance(b,d),m,prev+d)
                        latest['maxGapToNext']=max(latest['maxGapToNext'] or 0,g)
                assert min(end[0][2],b[0][2])>=-1e-10
                motion+=mech(end)-mech(b)
                check('freeGain',max(0,mech(end)-mech(b)))
                count['spans']+=1
                if e:
                    i=ball(e['incident'])
                    for label,x,y in zip(['position','speed','spin'],i,end):
                        check('free_'+label,delta(x,y))
                    sample=contact(e,pts,at)
                    if sample:shoe.append(sample)
                    b=ball(e['outgoing'])
                    impact+=energy(b)-energy(i)
                else:b=end
                prev=at
        assert eventIndex==len(r['events']) and len(shoe)==len(r['hits'])
        for a,c in zip(shoe,shoe[1:]):
            assert a['t']<c['t'] and a['maxGapToNext']>1e-11
        check('weightSupport',r['support']-supported)
        check('endEnergy',mech(ball(r['ball']))-start-motion-impact-perturb)
        for x,y in zip(ball(r['ball']),b):check('endState',delta(x,y))
        reports.append(dict(id=r['id'],shoe=shoe,support=supported,freeJ=motion,impactJ=impact,externalJ=perturb))
    print('Counts',dict(count))
    print('Maximum errors',dict(worst))
    for rpt in reports:
        if not (rpt['id'].startswith(('near/','9867857/','9867859/')) or rpt['id']=='9868816-Right-active'): continue
        for a in rpt['shoe']:
            print(rpt['id'],a['name'],*[round(a[x],10) for x in ['t','compression','restitution','extra','free','resetRate','rate','us','maxGapToNext','motorJ','ballJ']])
    with open(sys.argv[2],'x') as f:json.dump(dict(count=count,worst=worst,reports=reports),f,indent=2)
if __name__=='__main__':main()
