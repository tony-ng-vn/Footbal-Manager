"""A second implementation. Addresses events by time, extracts only the needed tracking lines, uses velocity components."""
from pathlib import Path
import math,csv,hashlib,sys,json
D=Path(__file__).resolve().parent
op=lambda f:f.open('rt',encoding='utf-8-sig')
def p(row,i):
    return complex(105*float(row[i]),68*float(row[i+1]))
def direction(v,u):
    if not math.isfinite(abs(v)+abs(u)) or not abs(u)>=.5 or abs(u)>35 or abs(v)>11:return None
    dot=(v*u.conjugate()).real
    against=dot<=-math.cos(math.pi/6)*abs(v)*abs(u)
    toward=dot>=math.cos(math.pi/6)*abs(v)*abs(u)
    return (0 if abs(v)<1 else 1 if against else 2 if toward else 3,
        2<=abs(v)<=4 and 1<=abs(u)<=5 and against,1<=abs(v)<=5 and abs(u)<=7 and dot<=-abs(v)*abs(u)/math.sqrt(2))
def recount(key):
    with op(D/f'arrival-events-{key}.csv') as c: events=list(csv.reader(c))[1:]
    labels={(r[0],r[3],round(25*float(r[5]))) for r in events if r[1]=='SET PIECE'}
    results=[]
    for team in ('Home','Away'):
        need={}
        for e in events:
            if not (e[0]==team and e[1]=='PASS' and e[9] and e[8]!=e[9]):continue
            if {'HEAD','GOAL KICK','CLEARANCE'}.intersection(set(e[2].split('-'))):continue
            start=round(25*float(e[5]));end=round(25*float(e[7]))
            if not 20<=end-start<=112 or (team,e[3],start) in labels:continue
            assert end not in need and p(e,10)!=p(e,12)
            need[end]=(int(''.join(s for s in e[9] if s.isdigit())),e[3],abs(p(e,12)-p(e,10)))
        sample={k-d for k in need for d in (0,5,15)}
        path=Path('/tmp/fmreview/real')/f'met_{key}_{team}.csv'
        with op(path) as stream:
            data=csv.reader(stream)
            next(data);names=next(data);header=next(data)
            poses={int(f[1]):f for f in data if f and int(f[1]) in sample}
        assert set(poses)==sample
        for t,(num,period,length) in need.items():
            c=names.index(str(num));assert c%2==1 and c>=3
            a,b,r=(poses[t-shift] for shift in [15,5,0])
            assert a[0]==b[0]==r[0]==period
            if not abs(p(r,c)-p(r,-2))<=2:continue
            q=direction(2.5*(p(b,c)-p(a,c)),2.5*(p(b,-2)-p(a,-2)))
            if q:results.append((q,t<=7500,8<=length<=16))
    def count(flags):
        s=[q for q,o,l in results if flags(o,l)]
        return dict(used=len(s),loose=sum(d for k,d,b in s),wider=sum(b for k,d,b in s),
            **{name:sum(k==i for k,d,b in s) for i,name in enumerate(['slow','opposite','following','oblique'])})
    orig=json.loads((D/f'arrival-tracked{key}.json').read_text())['counts']
    out={'main':count(lambda o,l:True),'open':count(lambda o,l:o),'short':count(lambda o,l:l)}
    for label in ('main','short'):
        for k,v in out[label].items():assert orig[label][k]==v,(label,k,v,orig[label][k])
    return out
assert direction(complex('nan'),3j) is None and direction(3j,-4j)==(1,True,True)
assert direction(3j,4j)==(2,False,False) and direction(0j,-7j)==(0,False,False)
out={k:recount(k) for k in ('1','2')}
print({k:v['open'] for k,v in out.items()})
with (D/'arrival-recount.json').open('x') as fp:json.dump(out,fp,indent=1)
