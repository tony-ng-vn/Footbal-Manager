"""Read the frozen observations from the unmodified and candidate support comparisons."""
from pathlib import Path
from fractions import Fraction as Q
from functools import lru_cache
from collections import Counter
import gzip,json,sys,statistics,time,itertools,hashlib
D=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())
initial=(D/'sensitivity-score.py').read_text()
assert initial.count("assert c['beyond']==(c['x']>c['line']-1)")==1
initial=initial.replace("assert c['beyond']==(c['x']>c['line']-1)","assert c['withoutFix']==(c['x']>c['line']-1)")
lib={'__name__':'first_target_analysis','__file__':str(D/'sensitivity-score.py')}
exec(compile(initial,'sensitivity-score.py','exec'),lib)
challenge=lib['challenge']
FRESH=lib['FRESH']
steps=lib['STEPS']
fq=lru_cache(maxsize=40000)(Q)
def ideal(c):
    d,h,m,f,b,l,F=[fq(c[k]) for k in ('depth','half','slide','forward','planLine','line','front')]
    adj=c['adjustment']
    if not isinstance(adj,dict):
        a=fq(adj)
    else:
        assert c.get('role','invert')=='invert' and 0<=adj['release']<=1 and 0<=adj['weight']<=1
        avg=sum(fq(v) for v in adj['backs'])/len(adj['backs'])
        a=h*(avg-fq(adj['slot']))*(1-fq(adj['release']))*fq(adj['weight'])
    root=m*f+b
    raw=d*h+root+a
    room=max(0,l-1-root)
    if d>0:
        assert F>=d
        applied=raw-d*max(0,h-room/F)
    else:applied=raw
    return applied-(l-1)
def review(rows):
    checks=Counter();miss=[];hard=Counter();examples={}
    def example(key,c):
        if key not in examples:examples[key]=c
    for r in rows:
        checks['total']+=1
        y=ideal(r)
        negative=r['depth']<0
        kind='unchanged' if negative else 'examined'
        checks[kind]+=1
        truth=y>0
        did=r['beyond']
        used=r['x']>r['line']-1
        tag='equal' if y==0 else 'past' if y>0 else 'below'
        checks[kind+'_'+tag]+=1
        if r['restart']:checks['restart']+=1
        if tag=='equal' and used:checks['old_equal_error']+=1
        if tag=='equal' and did:checks['new_equal_error']+=1
        if tag=='past' and not did:checks['new_missed_genuine']+=1
        if did!=truth:
            checks[kind+'_mismatch']+=1
            if len(miss)<3:miss.append(dict(raw=r,sign=str(y)))
        elif used!=truth:
            checks['repaired_on_same_input']+=1
            example('overjump' if used else 'missed',r)
        if not negative:
            limit=r['line']-1;origin=r['planLine']+1;move=r['slide']*r['forward']
            if limit+1==r['line']:room=limit-r['planLine']
            elif origin-1==r['planLine']:room=r['line']-origin
            else:room=None
            a=r['adjustment'];inv=isinstance(a,dict)
            drops=all(x<=a['slot'] for x in a['backs']) if inv else a<=0
            if room is None or not ((move<room and drops) or (move>room and not inv and a>=0)):
                checks['expensive']+=1
                hard[r['role']]+=1
                example('fallback',r)
        if truth:example('real',r)
    return dict(checks=checks,failures=miss,fallbacks=hard,examples=examples)
def stream(mode,arm):
    for seed in FRESH:
        base='line-'+mode+'-'+str(seed)+'.json'
        rec=read(D/('edge-'+base))
        result=read(D/('sensitivity-'+base))
        b=(D/('edge-'+base+'.audit.gz')).read_bytes()
        assert sha(b)==rec['audit']
        data=json.loads(gzip.decompress(b))
        assert len(data)==2
        assert data[arm]['dt']==[0,41e-9][arm]
        check=result['digest'] if not arm else result['rows'][0]['digest']
        assert data[arm]['digest']==check
        for c in data[arm]['calls']:
            yield dict(c,seed=seed)
def score(mode):
    t=time.process_time()
    original=next(s for s in read(D/'sensitivity-score.json') if s['arm']=='ref' and s['mode']==mode and len(s['details'])==48)
    assert original['small']['edge']==36
    updated=challenge(mode,'line',FRESH,'line-sample','line-read')
    assert not updated['missing'] and len(updated['details'])==48
    for s in [original,updated]:
        print(mode,s['arm'],s['small']['n'],'earliest',Counter(k['m']['why'] for k in s['details'] if abs(k['dt'])<.001),
            'by 12s',s['small']['times'],'touches',s['small']['event'])
    audit=[review(stream(mode,k)) for k in range(2)]
    print([a['checks'] for a in audit])
    return dict(original=original['groups'],variant=updated,exact=audit,timing=time.process_time()-t)
if __name__=='__main__':
    modes=['base','flip','swap']
    for mode in sys.argv[1:]:
        assert mode in modes
        target=D/f'line-evidence-{mode}.json'
        out=score(mode)
        if not target.exists():
            with target.open('x') as f:json.dump(out,f,indent=2)
        else:
            old=read(target)
            out['timing']=old['timing']
            assert old==json.loads(json.dumps(out))
        print('seconds',out['timing'])
        assert not any(r['failures'] for r in out['exact'])
