"""Keep all correlated arms, distinguish side-specific records and strict mirror draws."""
import sys, gzip, json, math
from pathlib import Path
from collections import Counter,defaultdict
def read(path):
    with gzip.open(path,'rt') as f:return json.load(f)
def count(rows,where):return sum(bool(where(x)) for x in rows)
def tally(booleans):
    q=Counter((bool(x),bool(y)) for x,y in booleans)
    kept=q[True,True]
    loss=q[True,False]
    gain=q[False,True]
    return dict(n=sum(q.values()),old=kept+loss,new=kept+gain,gain=gain,loss=loss)
def paired(params):
    cases=defaultdict(list)
    for key,o,n in params:cases[key].append((o,n))
    assert all(len(case)==2 for case in cases.values())
    return tally((all(x for x,y in case),all(y for x,y in case)) for case in cases.values())
def flags(x):
    a,b=x['old'],x['now']
    out=[]
    for player in ['A','B']:
        if player not in a:continue
        for tag in ['credit','long','miss','launch']:
            if bool(a[player][tag])!=bool(b[player][tag]):out.append(player+tag+('+' if b[player][tag] else '-'))
    if a['clean'] and not b['clean']:out.append('lost clean')
    if x['d']['switch']:out.append('new first')
    if x['d']['decision']:out.append('decision')
    for i,v in enumerate(x['d']['deltas']):
        if abs(v['us'])>100:out.append('time'+str(i))
        if v['deg']>1:out.append('angle'+str(i))
        if v['forwardChange']:out.append('forward'+str(i)+('-' if v['loss'] else '+'))
    return out
def group(xs):
    def n(f):return count(xs,f)
    def both(f):return tally((f(x['old']),f(x['now'])) for x in xs)
    r=dict(n=len(xs),clean=both(lambda m:m['clean']),hit=both(lambda m:bool(m['seq'])),validHit=both(lambda m:m['clean'] and m['seq']),
           repeat=both(lambda m:m['repeated']),pair=both(lambda m:'A' in m['seq'] and 'B' in m['seq'] and m['clean']))
    for tag in ['A','B']:
        q=[x for x in xs if tag in x['now']]
        if not q:continue
        r[tag]={k:tally((x['old'][tag].get(k),x['now'][tag].get(k)) for x in q) for k in ['credit','long','launch','miss','unsupported','unknown','later']}
    hist=[x for x in xs if 'historical' in x]
    if hist:
        r['nominal']={k:tally((x['historical'][k],x['now']['A'][k]) for x in hist) for k in ['credit','long','miss']}
    r['stops']=Counter(x['now']['stop']['reason'] for x in xs if x['now']['stop'])
    r['oldFailures']=Counter((x['old']['invalid'] or x['old']['stop'])['reason'] for x in xs if not x['old']['clean'])
    r['changes']={k:n(lambda x:x['d'][k]) for k in ['switch','changed','decision']}
    r['changes']['check']=n(lambda x:x.get('check'))
    r['changes']['motion']=n(lambda x:x.get('check') and not x['check']['motion'])
    r['changes']['badPrefix']=n(lambda x:x.get('check') and (x['check']['preDecision'] or not x['check']['preMotion'] or not x['check']['preBall']))
    r['changes']['meaningfulMotion']=n(lambda x:x.get('check') and not x['check']['motion'] and not x['d']['decision'])
    r['changes']['creditLosses']=n(lambda x:any(x['old'].get(s,{}).get('credit') and not x['now'][s]['credit'] for s in ['A','B']))
    for name,i in [('first',0),('later',1)]:
        deltas=[v for x in xs for v in (x['d']['deltas'][1:] if i else x['d']['deltas'][:1])]
        r[name]=dict(count=len(deltas),time=count(deltas,lambda v:abs(v['us'])>100),angle=count(deltas,lambda v:v['deg']>1),
            forwardLoss=count(deltas,lambda v:v['loss']),forwardGain=count(deltas,lambda v:v['forwardChange'] and not v['loss']),
            maxUs=max([0]+[abs(v['us']) for v in deltas]),maxDeg=max([0]+[v['deg'] for v in deltas]))
    ledgers=[x['now']['ledger'] for x in xs if 'ledger' in x['now']]
    r['physical']={k:sum(m[k] for m in ledgers) for k in ['shoes','pitch','press']}
    for k in ['extra','required','maxMotor','minMotor','residual','energy','maxGap','minRate']:
        r['physical'][k]=(min if k.startswith('min') else max)([0]+[m[k] for m in ledgers])
    return r
def series(r):
    rows=r['rows']
    arms=list(rows[0]['arms'])
    result={}
    for k in arms:
        values=[(v['key'],v['arms'][k]['old'],v['arms'][k]['now']) for v in rows]
        for side in ['A','B']:
            if side not in values[0][1]:continue
            for tag in ['credit','long','miss']:
                result[k+'.'+side+'.'+tag]=paired((key,a[side][tag],b[side][tag]) for key,a,b in values)
    if rows[0]['now']:
        for k,v in rows[0]['now'].items():
            if isinstance(v,dict):
                for j in v:
                    result[k+'.'+j]=paired((x['key'],x['was'][k][j],x['now'][k][j]) for x in rows)
            else:result[k]=paired((x['key'],x['was'][k],x['now'][k]) for x in rows)
    return result
def make(folder,files,out):
    by=defaultdict(list)
    table={}
    exceptions=[]
    for file in files:
        r=read(folder/(file+'.json.gz'))
        rows=r['rows']
        flat=[v for x in rows for v in x['arms'].values()]
        assert len(flat)==r['runs']
        by[r['kind']].extend(flat)
        raw=group(flat)
        mirror=series(r)
        result={k:group([v['arms'][k] for v in rows]) for k in rows[0]['arms']}
        table[file]=dict(all=raw,mirror=mirror,arms=result)
        print(file,'clean',raw['clean'],'flags',raw['first']['time'],raw['first']['angle'],'losses',raw['changes']['creditLosses'],'stops',dict(raw['stops']))
        for x in rows:
            for arm,v in x['arms'].items():
                reasons=flags(v)
                if reasons:exceptions.append([file,x['key'],x['side'],arm,reasons])
        for k in ['chosen.A.credit','fixed.A.credit','chosen.A.long','active.clear','fixed.clear','active.long','responds','both','causal','credit','long']:
            if k in mirror:
                q=mirror[k]
                print(' ',k,q['old'],q['new'],'+',q['gain'],'-',q['loss'],'of',q['n'])
    for kind,flat in by.items():
        res=group(flat)
        table[kind]=res
        print(kind,'complete',json.dumps(res))
    with out.open('x') as f:json.dump(dict(tables=table,exceptions=exceptions),f,indent=1)
if __name__=='__main__':
    folder=Path(sys.argv[1])
    kinds=['timing-controls','timing-validation','timing-final','timing-broad','encounter-validation','encounter-broad','encounter-return','encounter-open']
    if '--fresh' in sys.argv:kinds=['solo-ordinary','solo-wider','pair-ordinary','pair-wider','angle-oblique']
    make(folder,kinds,folder/'summary.json')
