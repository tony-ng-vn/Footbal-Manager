"""Read only records already selected in the Metrica release-space calculation."""
import csv, sys, time
from collections import defaultdict
from afterplay import *
def xy(r,i):return complex(105*float(r[i]),68*float(r[i+1]))
def identity(team,name):return team+'-'+name.replace(' ','')
def study(k):
 src=read(f'arrival-tracked{k}.json')['sha256']
 def raw(p,key):
    assert digest(p.read_bytes())==src[key]
    with p.open() as f:yield from csv.reader(f)
 events=list(raw(D/f'arrival-events-{k}.csv','events'))[1:]
 select=read(f'space-game{k}.json')['rows']
 dead={(r[0],r[3],int(r[4])) for r in events if r[1]=='SET PIECE'}
 index=defaultdict(list)
 passages=defaultdict(list)
 stops=defaultdict(list)
 ids=defaultdict(set)
 for i,r in enumerate(events):
    start,end=int(r[4]),int(r[6]);period=r[3]
    if r[1] in ('PASS','SHOT','BALL LOST','RECOVERY','BALL OUT','SET PIECE','FAULT RECEIVED'):
        passages[period].append((start,i,r[1]))
    if r[1]=='SET PIECE':stops[period].append(start)
    if r[1]!='PASS' or not r[9] or r[8]==r[9] or not 20<=end-start<=112:continue
    if (r[0],period,start) in dead or any(w in r[2] for w in ['HEAD','GOAL KICK','CLEARANCE']):continue
    length=abs(xy(r,10)-xy(r,12));pace=length/(end/25-start/25)
    index[(round(length,6),round(pace,6))].append(i)
 def find(q):return index[(round(q['length'],6),round(q['speed'],6))]
 assert all(find(q) for q in select)
 need=set()
 for q in select:
    for i in find(q):
        r=events[i]
        end=int(r[6]);start=int(r[4])
        need.update([start,end-15,end-5])
        need.update(range(end,end+33))
 d=defaultdict(dict); clock={}
 for label in ('Home','Away'):
    source=raw(Path('/tmp/fmreview/real')/f'met_{k}_{label}.csv',label)
    next(source);num=next(source);name=next(source)
    who={i:identity(label,name[i]) for i,c in enumerate(num) if c}
    assert all(w==label+'-Player'+num[j] for j,w in who.items())
    for row in source:
        if not row:continue
        j=int(row[1])
        if j not in need:continue
        eq=row[:3]+row[-2:]
        if label=='Home':
            assert j not in clock
            clock[j]=eq
            d[j]['ball']=xy(row,-2)
        else:assert clock[j]==eq
        for col,player in who.items():
            z=xy(row,col)
            if ok(z):d[j][player]=z
 used=set(); samples=[];noevents=0
 for n,q in enumerate(select):
    matched=[]
    for i in find(q):
        r=events[i];p=identity(r[0],r[9]);start=int(r[4]);end=int(r[6]);period=r[3]
        if any(p not in d[j] for j in [start,end,end-15,end-5]):continue
        u,v=xy(r,10),xy(r,12)
        unit=(v-u)/abs(v-u)
        prev=d[start][p]
        strain=dot(d[end][p]-prev,unit)
        lead=dot(v-prev,unit)
        later=abs(d[end-5][p]-d[end-15][p])/.4
        if max(abs(q['strain']-strain),abs(q['lead']-lead),abs(later-q['later']))>1e-7:continue
        matched.append((i,p,start,end,period))
    assert len(matched)==1,(k,n,len(matched))
    i,p,start,end,period=matched[0]
    assert i not in used
    used.add(i)
    assert abs(d[end]['ball']-d[end][p])<=2
    assert clock[end][0]==period and abs(float(clock[end][2])-end/25)<.01
    picks=sorted((a,j,t) for a,j,t in passages[period] if end<=a<=end+30 and i!=j)
    if picks:
        stamp,j,typ=picks[0]
        tag=['pass' if typ=='PASS' else 'shot' if typ=='SHOT' else 'restart' if typ=='SET PIECE' else 'break',round((stamp-end)/25,6),identity(events[j][0],events[j][8])==p]
    else:tag=None;noevents+=1
    group={}
    for j in range(end,end+33):
        if j not in clock:continue
        if clock[j][0]!=period:group[j]='period'
        elif any(end<=v<=j for v in stops[period]):group[j]='restart'
        else:group[j]=d[j]
    samples.append(make(q,group,end,25,p,tag,dict(event=i+2,period=int(period),frame=end)))
 assert len(samples)==len(select)
 return dict(input=src,space=digest((D/f'space-game{k}.json').read_bytes()),rows=samples,matched=len(samples),noEvent=noevents,program=digest((D/'afterplay.py').read_bytes()),reader=digest(Path(__file__).read_bytes()))
if __name__=='__main__':
 k=int(sys.argv[1]);assert k in (1,2)
 out=study(k)
 print(k,out['matched'],out['noEvent'],Counter(v.get('skip','full') for v in out['rows']),round(time.process_time(),3))
 if 'save' in sys.argv:saved('after-real-'+str(k),out)
