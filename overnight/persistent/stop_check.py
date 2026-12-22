"""Independent signed axial time-of-impact check for the proposed hard stop only."""
import json
from pathlib import Path
from decimal import Decimal as D, getcontext
getcontext().prec=60
o=Path(__file__).resolve().parent
reference=json.loads((o/'stop.json').read_text(),parse_float=D)
m,M,e,U,omega,give=(reference[k] for k in ('m','M','e','U','omega','give'))
H=D(1)/120
zero=D(0)
eps=D('1e-49')
T=M+m
def run(r,k,sign):
    # X is the common ball / free support displacement. Y is the strut
    # displacement. Physical radii already cancel at the initial contact.
    # The moving stop is a third surface Z(t) = sign * (U*t-r).
    X=Y=t=v=peak=zero
    w=carrier=sign*U
    bearing=not r
    log=[]
    for j in range(k):
        horizon=H*(j+1)/k
        while t<horizon:
            gap=sign*(X-Y)
            budget=sign*(Y-carrier*t)+r
            assert gap>=-eps and budget>=-eps
            peak=max(peak,gap)
            nexts=[(horizon,'zCut')]
            if not bearing and sign*(carrier-w)>eps:
                nexts.append((t+budget/(sign*(carrier-w)),'ankle'))
            close=sign*(w-v)
            if close>eps:
                nexts.append((t+gap/close,'ball'))
            at,event=min(nexts)
            assert t<=at<=horizon
            X+=v*(at-t)
            Y+=w*(at-t)
            t=at
            if event=='zCut':break
            if event=='ankle':
                assert abs(Y-carrier*t+sign*r)<eps and sign*(X-Y)>eps
                motor=M*(carrier-w)
                w=carrier
                bearing=True
                kind='stop'
                A=B=zero
            else:
                assert abs(X-Y)<eps
                residual=min(U,omega*give)/(1+omega*t) if log else zero
                restitution=max(zero,e*e-(residual/close)**2).sqrt()
                inverse=D(1)/T+(zero if bearing else D(1)/M)
                A=(1+restitution)*(w-v)/inverse
                B=M*A/T
                motor=A if bearing else zero
                v+=A/T
                w+=(motor-A)/M
                kind='carried' if bearing else 'free'
                assert sign*(v-w)>=-eps and sign*A>0
            assert len(log)<24
            log.append((kind,t,sign*A,sign*B,sign*motor))
    return dict(t=t,v=sign*v,a=sign*w,peak=max(peak,sign*(X-Y)),gap=sign*(X-Y),used=sign*(carrier*t-Y)),log

errors={}
def check(key,diff):
    errors[key]=max(abs(diff),errors.get(key,zero))
    assert abs(diff)<D('1e-12'),(key,diff)
records=hits=stops=0
for row in reference['rows']:
    a=row['oracle']
    for k in (1,2,4,8,16,32,64,128):
        for sign in (-1,1):
            end,log=run(a['r'],k,sign)
            assert len(log)==len(a['rows'])
            for (kind,t,ja,jb,motor),b in zip(log,a['rows']):
                assert kind==b['kind']
                check('time_s',t-b['t'])
                for key,val in dict(ja=ja,jb=jb,driver=motor).items():check('impulse_Ns',val-b[key])
                hits+=kind!='stop'
                stops+=kind=='stop'
            for key,val in end.items():check(key,val-a[key])
            records+=1
report=dict(paths=records,ballGroups=hits,internalStopEvents=stops,maximumErrors={k:float(v) for k,v in errors.items()})
print(report)
(o/'stop-check.json').write_text(json.dumps(report,indent=2)+'\n')
