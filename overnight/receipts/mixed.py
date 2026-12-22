"""An impact is an event with a time within the 20 Hz measurement interval."""
from pathlib import Path
from collections import Counter
from statistics import median
import sys,gzip,json,hashlib
D=Path(__file__).resolve().parent
def vec(measured,j=0):
    return complex(*measured[j:j+2])
def dot(p,h):
    return (p*h.conjugate()).real
def pos(row):
    return complex(row['x'],row['y'])
def p(v):
    return round(v,6)
def value(f,a,b):
    return f*a+(1-f)*b
def label(row):
    if row['action']=='receive':return 'wait' if row['room'] else 'race'
    return row['action']
def summary(pop):
    def count(f):
        return len([r for r in pop if f(r)])
    def tab(k):return dict(Counter(r[k] for r in pop))
    def num(k):return [r[k] for r in pop if r[k]!=None]
    med={key:p(median(num(key))) if num(key) else None for key in [
        'f','impact','first','second','firstErr','secondErr','thirdErr','changeFree','mixError','missing','target1','target2','forward1','forward2']}
    return dict(n=len(pop),named=count(lambda r:r['named']),firstLabels=tab('a'),secondLabels=tab('b'),
        withinHalf=count(lambda r:r['mixError']<.5),closes=count(lambda r:r['secondErr']<r['firstErr']),
        raceWait=count(lambda r:r['a']=='race' and r['b']=='wait'),
        firstBack2=count(lambda r:r['target1']<=-2),secondBack2=count(lambda r:r['target2']<=-2),
        thirdSeen=len(num('thirdErr')),med=med)
def run(arm):
    counts=Counter()
    source=[]
    rows=[]
    details=[]
    maxExact=maxSight=0
    for seed in (83167,2201,2202,2203,2204,2205):
        name='mixed-'+str(seed)+('' if arm=='base' else '-'+arm)+'.json.gz'
        b=(D/name).read_bytes();f=json.loads(gzip.decompress(b))
        code='sim'+str(seed)+('' if arm=='base' else '-'+arm)
        assert f['digest']==json.loads((D/f'arrival-{code}.json').read_text())['audit']['match']['prefix']
        assert f['arm']==arm and f['seed']==seed
        source.append([name,len(f['rows']),hashlib.sha256(b).hexdigest(),f['digest']])
        extra={}
        if arm=='base':
            d=json.loads(gzip.decompress((D/f'room-{seed}.json.gz').read_bytes()))
            assert d['digest']==f['digest']
            extra={(q['tick'],q['id']):q for q in d['records']}
        for r in f['rows']:
            counts['recorded']+=1
            obs=r['glimpses']
            assert len(obs)==4 and all(q['tick']==r['k']+i for i,q in enumerate(obs))
            valid=[x['sight']!=None and x['sight'][4]==0 for x in obs]
            for j in [1,2,3]:
                if valid[j-1] and valid[j]:
                    w,z=obs[j-1]['sight'],obs[j]['sight']
                    maxSight=max(maxSight,abs(20*(vec(z)-vec(w))-vec(z,2)))
                    assert maxSight < 1e-9
                    counts['sensor']+=1
                    if arm=='base' and obs[j]['action']=='receive':
                        old=extra[(r['k']+j,r['actor'])]
                        assert old['perception']==z[:4] and old['age']==0 and old['arm']==('room' if obs[j]['room'] else 'race')
                        counts['matchedPrior']+=1
            if not all(valid[:3]):
                counts['noInitialSequence']+=1
                counts['missingAt']+=int(not valid[0])
                counts['missingFirst']+=int(not valid[1])
                counts['missingSecond']+=int(not valid[2])
                continue
            if r['prior']:counts['earlierHit']+=1;continue
            if r['e']<=r['k']+2:counts['short']+=1;continue
            h=r['impact']; u=vec(h['before']);v=vec(h['after'])
            if not abs(v)>0:counts['vertical']+=1;continue
            # Reconstruct the substep using the contact solver's own fraction.
            sub=(r['release']*20-r['k'])*6-h['fraction']
            assert abs(sub-round(sub))<1e-8 and -.1<sub<5.1
            phase=(round(sub)+h['fraction'])/6
            assert 0<=phase<=1
            start=vec(r['start'])
            a,b,c,d=obs
            head=v/abs(v)
            x,y,z=[vec(q['sight']) for q in (a,b,c)]
            vel1=vec(b['sight'],2);vel2=vec(c['sight'],2)
            vel3=vec(d['sight'],2) if valid[3] and r['e']>r['k']+3 else None
            exact=value(phase,(start-x)*20/phase if phase>1e-10 else u,
                (y-start)*20/(1-phase) if phase<1-1e-10 else v)
            maxExact=max(maxExact,abs(vel1-exact))
            assert maxExact<1e-6,(seed,r['release'],phase,maxExact)
            target=lambda q:dot(vec(q['target'])-pos(q),head)
            forward=lambda q:dot(complex(q['vx'],q['vy']),head)
            result=dict(seed=seed,id=r['actor'],named=r['actor']==r['named'],t=r['release'],f=phase,impact=abs(v),first=abs(vel1),second=abs(vel2),
                firstErr=abs(vel1-v),secondErr=abs(vel2-v),missing=dot(v-vel1,head),before=abs(u),
                thirdErr=abs(vel3-v) if vel3!=None else None,changeFree=abs(vel3-vel2) if vel3!=None else None,
                mixError=abs(vel1-value(phase,u,v)),target1=target(b),target2=target(c),
                forward1=forward(b),forward2=forward(c),a=label(b),b=label(c))
            rows.append(result)
            if arm=='base' and seed==83167 and abs(result['t']-43.62121968)<1e-5:
                details.append(result)
    metrics={'all':summary(rows),'first':summary([r for r in rows if r['f']<=.25]),'middle':summary([r for r in rows if .25<r['f']<.75]),
             'last':summary([r for r in rows if r['f']>=.75]),'named':summary([r for r in rows if r['named']]),
             'rest':summary([r for r in rows if not r['named']]),'moving':summary([r for r in rows if r['before']>.5]),
             'noMovement':summary([r for r in rows if r['before']<=.5])}
    assert metrics['all']['n']+sum(counts[k] for k in ['noInitialSequence','earlierHit','short','vertical'])==counts['recorded']
    return dict(sources=source,counts=dict(counts),maxIdentityResidual=maxExact,maxSensorError=maxSight,stats=metrics,example=details)
if __name__=='__main__':
    out={}
    for arm in ['base','flip','swap']:
        r=run(arm)
        out[arm]=r
        print(arm,r['counts'])
        for k in ['all','first','middle','last']:
            a=r['stats'][k];print(k,a['n'],[a['med'][q] for q in ['firstErr','secondErr','mixError']],a['raceWait'])
    print(out['base']['example'])
    dest=D/'mixed.json'
    if '--save' in sys.argv:
        with dest.open('x') as g:json.dump(out,g,indent=1);g.write('\n')
    elif '--check' in sys.argv:assert json.loads(dest.read_text())==out
