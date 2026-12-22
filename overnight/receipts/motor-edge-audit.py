"""Verify the exact boundary independently, then tally measured consequences after one real 50 ms motor step."""
from pathlib import Path
from fractions import Fraction as Q
from collections import Counter
import hashlib, sys, json
from statistics import median
P=Path(__file__).resolve().parent
def load(p):return json.loads((P/p).read_bytes())
def sha(p):return hashlib.sha256((P/p).read_bytes()).hexdigest()
def valid(a):
    d,h,m,f,b,l,F=[Q(a[k]) for k in ('depth','half','slide','forward','planLine','line','front')]
    R=l-1-m*f-b
    assert d==F and 0<R<F*h
    assert a['role'] not in ('invert','pivot','false-nine','eight')
    assert d*h+m*f+b-d*max(0,h-R/F)==l-1
    assert a['x']>a['line']-1 and Q(a['x'])>l-1
    assert a['raw']==a['depth']*a['half']+(a['slide']*a['forward']+a['planLine'])
    return float(Q(a['x'])-(l-1))
def summary(mode,seeds):
    C=Counter()
    roles=Counter()
    greatest=None
    inert=None
    spans=[]
    marks=[]
    allrows=[]
    evidence={}
    for s in seeds:
        file=lambda k:f'motor-edge-{k}-{mode}-{s}.json'
        control=load(file('control'))
        fork=load(file('fork'))
        for k in ('head','seed','stamp','mode','program'):
            assert control[k]==fork[k]
        assert control['program']==sha('motor-edge.mjs')
        evidence[s]=[sha(file('control')),sha(file('fork'))]
        prev={}
        rates=[]
        seen=set()
        for row in fork['rows']:
            i,t=row['id'],row['tick']
            assert (t,i) not in seen and 0<=t<1200
            seen.add((t,i))
            d=valid(row['audit'])
            marks.append(d)
            roles[row['audit']['role']]+=1
            if i not in prev or prev[i][0]!=t-1:
                spans.append(1)
                prev[i]=(t,len(spans)-1)
            else:
                spans[prev[i][1]]+=1
                prev[i]=(t,prev[i][1])
            rates.append(row['shift'])
            allrows.append(row)
            C['commands']+=1
            C['smallRequest']+=row['target']<.01
            C['underPicometre']+=row['shift']<1e-12
            C['gt1mm']+=row['shift']>.001
            C['gt5mm']+=row['shift']>.005
            C['heading']+=row['turn']>.1
            C['other']+=row['collateral']>.001
            C['boot5mm']+=row['boot']>.005
            C['asked1metre']+=row['target']>1
            C['largeAndNoResponse']+=row['target']>1 and row['shift']<1e-12
            C['largeAndShift']+=row['target']>1 and row['shift']>.005
        assert len(set(t for t,_ in seen))==fork['verified']
        C['ticks']+=fork['verified']
        C['otherRequest']+=fork['filtered']
        peak=fork.get('largest')
        if peak and (not greatest or peak['shift']>greatest['shift']):greatest=dict(peak,seed=s)
        if not inert and fork.get('unchanged'):inert=dict(fork['unchanged'],seed=s)
    C['intervals']=len(spans)
    assert sum(spans)==C['commands']
    return dict(mode=mode,counts=C,roles=roles,maxStreak=max(spans),longer=sum(n>1 for n in spans),
        median=median(r['shift'] for r in allrows),peak=max(marks),greatest=greatest,inert=inert,evidence=evidence)
if __name__=='__main__':
    R=[summary('base',[83167,2201,2202,2203,2204,2205])]
    if sys.argv[1:]!=['pilot']:R.extend(summary(s,range(9877000,9877012)) for s in ['base','flip','swap'])
    for r in R:
        p=r['greatest']
        print(r['mode'],dict(r['counts']),r['roles'],r['maxStreak'],r['longer'],r['peak'],r['median'],p['shift'],p['id'],p['tick'],p['seed'])
    if sys.argv[1:]==['save']:
        with (P/'motor-edge-audit.json').open('x') as out:json.dump(R,out,indent=1)
