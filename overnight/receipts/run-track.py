"""Keep air/ground uncertainty. Includes no identifiable records in saved output."""
from runline import *
import csv,sys,hashlib
from collections import Counter
def xy(row,n):return complex(float(row[n])*105,float(row[n+1])*68)
def goal(k):
    from runcheck import addrow,analyze
    extended=len(sys.argv)>2 and sys.argv[2]=='check'
    results=dict(event=[],observed=[]);skip=Counter();check=Counter()
    source=json.loads((D/f'arrival-tracked{k}.json').read_text())
    def lines(file,key):
        assert hashlib.sha256(file.read_bytes()).hexdigest()==source['sha256'][key]
        with file.open() as fp:yield from csv.reader(fp)
    e=list(lines(D/f'arrival-events-{k}.csv','events'))[1:]
    dead={(x[0],x[3],x[4]) for x in e if x[1]=='SET PIECE'}
    for team in ['Home','Away']:
        pick=[]
        for row in e:
            if not (row[0]==team and row[1]=='PASS' and row[9] and row[8]!=row[9]):continue
            if (team,row[3],row[4]) in dead or any(w in row[2] for w in ['HEAD','GOAL KICK','CLEARANCE']):continue
            a,t=int(row[4]),int(row[6])
            if 20<=t-a<=112:pick.append((row,a,t))
        needed={i for _,a,t in pick for i in (range(a-10,t+1) if extended else (a-10,a,t-15,t-5,t))}
        path=Path('/tmp/fmreview/real')/f'met_{k}_{team}.csv'
        it=lines(path,team);next(it);columns=next(it);next(it)
        pos={int(r[1]):r for r in it if r and int(r[1]) in needed}
        for row,a,t in pick:
            i=columns.index(row[9].replace(' ','')[6:])
            z=pos[t]
            if abs(xy(z,i)-xy(z,-2))>2:continue
            v=abs(xy(pos[t-15],-2)-xy(pos[t-5],-2))/.4
            if not .5<=v<=35 or abs(xy(pos[t-15],i)-xy(pos[t-5],i))/.4>11:continue
            check['eligible']+=1
            if any(f not in pos or pos[f][0]!=row[3] for f in (a-10,a,t-15,t-5,t)):skip['period']+=1;continue
            p=[xy(pos[f],i) for f in (a-10,a,t-15,t-5)]
            b,c=xy(row,10),xy(row,12)
            d,f=xy(pos[a],-2),xy(pos[t],-2)
            if not all(isfinite(abs(x)) for x in [b,c,d,f]+p):skip['missing']+=1;continue
            if abs(p[1]-p[0])>11*.4:skip['speed']+=1;continue
            if min(abs(b-c),abs(d-f))<1e-5:skip['zero length']+=1;continue
            check['launch over 2m']+=abs(b-d)>2
            check['end over 2m']+=abs(c-f)>2
            for src,u,w in [('event',b,c),('observed',d,f)]:
                r=measure(u,w,*p);r['time']=t/25
                if extended:
                    ok=abs(b-d)<=2 and abs(c-f)<=2 and all(n in pos and pos[n][0]==row[3] and isfinite(abs(xy(pos[n],i))) for n in range(a-10,t+1))
                    addrow(r,u,w,xy(z,i),p[1],t/25,a/25,ok,previous=xy(pos[t-1],i))
                    assert isfinite(r['early'])
                results[src].append(r)
    assert check['eligible']==source['counts']['main']['used']
    assert len(results['event'])+sum(skip.values())==check['eligible']
    body=dict(checks=dict(check),skip=dict(skip),**{k:compare(v) for k,v in results.items()})
    if extended:
        assert body==json.loads((D/f'run-game{k}.json').read_text())
        y={s:analyze(v) for s,v in results.items()}
        with (D/f'run-check-game{k}.json').open('x') as fp:json.dump(y,fp,indent=1)
        print(k,y['event']['both'])
    else:save('game'+k,body)
goal(sys.argv[1])
