from afterplay import *
import sys
from retention import SEEDS
from collections import defaultdict
def group(tag):
 if tag in ('1','2'):names=['real-'+tag]
 elif tag=='real':names=['real-1','real-2']
 else:names=['sim-'+rowkey(tag,s) for s in SEEDS]
 out=[]
 for k in names:
    x=unz('after-'+k+'.json.gz')
    real=k.startswith('real')
    assert x['program']==digest((D/'afterplay.py').read_bytes())
    assert x['reader']==digest((D/('after-real.py' if real else 'after-match.py')).read_bytes())
    if not real:assert x['frame']==digest((D/'after-frames.mjs').read_bytes())
    orig=read('space-'+('game'+k[-1] if real else k[4:])+'.json')
    for r,y in zip(x['rows'],orig['rows'],strict=True):
        for f in ('later','n','d','strain','length','end'):assert r[f]==y[f]
        assert decide(r)==r['common']
        out.append(r)
 return out
def s(rows):
 ok=[x for x in rows if 'skip' not in x]
 def count(f):return sum(bool(f(x)) for x in ok)
 med=lambda f:median([x[f] for x in ok]) if ok else None
 return dict(total=len(rows),n=len(ok),missing=Counter(x['skip'] for x in rows if 'skip' in x),pos=count(lambda x:x['common']),
       tag=Counter((x['earlyEvent'] or ['none'])[0] for x in ok),unknown22=count(lambda x:x['missing22']),
       nearest=count(lambda x:x['common'] and not x['closer'] and not x['missing22']),
       rival=count(lambda x:x['common'] and x['rival']),someone=count(lambda x:x['common'] and x['closer']),
       previous=[count(lambda x:x['before']),count(lambda x:x['before'] is not None)],later=[count(lambda x:x['after']),count(lambda x:x['after'] is not None)],
       rot=[count(lambda x:x['negative']),count(lambda x:x['negative'] is not None)],
       chord=[count(lambda x:x['common'] and x['rangeMax']>=.01),count(lambda x:x['rangeMax']>=.01)],
       max12cm=count(lambda x:x['nearAll']<=.12),vectors5cm=count(lambda x:max(0,x['ball']**2+x['run']**2-2*x['dot'])<.05**2),
       nearMedian=med('near'),distanceMedian=med('run'),progressMedian=med('ball'),
       player=[count(lambda x:x['run']>=m) for m in (1,2,3)],
       ball=[count(lambda x:x['ball']>=m) for m in (1,2,3)],
       nearby=[count(lambda x:x['near']<=m) for m in (1,1.5,2)],
       joint=[[count(lambda x:decide(x,a,m)) for m in (1,2,3)] for a in (1,1.5,2)],native=count(lambda x:decide(x,native=True)),
       check=[[v['label'],v['run'],v['ball'],v['near'],v['earlyEvent']] for wanted in [True,False] for v in [next((x for x in ok if x['common']==wanted and not x['earlyEvent'] and not x['missing22'] and not x['closer']),None)] if v])
def stratify(data,n):
 groups=defaultdict(list)
 for x in data:
    if x['d'] is None or x['n']!=11:continue
    key=('open' if x['d']>=4 else 'closer','low' if x['later']<1 else 'medium' if x['later']<3 else 'high','long' if x['length']>=12 else 'short')
    groups[' '.join(key[:n])].append(x)
 return groups
def commonmix(real,sim,n,early):
 v={}
 def ready(d):return [x for x in d if 'skip' not in x and (not early or x['earlyEvent'] is None)]
 def col(x):return [len(x),sum(r['common'] for r in x),sum(r['run']>=2 for r in x),sum(r['near']<=1.5 for r in x)]
 a,b=(stratify(ready(items),n) for items in (real,sim))
 for k in sorted(set(a)|set(b)):v[k]=[col(a[k]),col(b[k])]
 cells={key:t for key,t in v.items() if min(z[0] for z in t)>=5}
 denom=sum(t[1][0] for t in cells.values())
 standardized=[[round(sum((t[i][j]/t[i][0])*t[1][0] for t in cells.values())/denom,5) if denom else None for j in (1,2,3)] for i in (0,1)]
 return dict(n=denom,standardized=standardized,stable=list(cells),table=v)
if __name__=='__main__':
 pool={k:group(k) for k in ('1','2','real','base','flip','swap')}
 report={}
 for k,v in pool.items():
    allrows=s(v);slow=s([x for x in v if not x['earlyEvent']])
    a=dict(full=allrows,noEvent=slow)
    if k not in ('1','2','real'):
        a.update(matched=commonmix(pool['real'],v,2,False),detailed=commonmix(pool['real'],v,3,False),
          eventFree=commonmix(pool['real'],v,2,True),detailedFree=commonmix(pool['real'],v,3,True))
    report[k]=a
    def row(t):return [t['total'],t['n'],t['pos'],t['native'],t['nearest'],t['player'][1],round(t['distanceMedian'],3),round(t['nearMedian'],3),t['rot']]
    print(k,row(allrows),row(slow))
    if 'matched' in a:
        for label in ['matched','detailed','eventFree']:
            print(label,a[label]['n'],a[label]['standardized'])
 if 'save' in sys.argv:
    with (D/'after-score.json').open('x') as fp:json.dump(report,fp,indent=1)
