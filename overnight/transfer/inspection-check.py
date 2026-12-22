from pathlib import Path
import json,csv,math,gzip,itertools,collections,os
O=Path(os.environ['O'])
E=Path(os.environ['E'])
get=lambda p:json.loads(p.read_bytes())
compressed=lambda p:json.loads(gzip.decompress(p.read_bytes()))
w=get(O/'witness.json')
data=compressed(O/'receipt-2201.json.gz')['input']
coords=list(csv.DictReader((O/'inspection.csv').open()))
assert len(coords)==3*19*2*2
dt=data['dt']
# Exact stale or fresh gaze and ball sightings are retained with the rows.
players=[p['id'] for p in data['roster']]
i,j=map(players.index,('away-6','home-10'))
roots=[[p['x'],p['y']] for p in data['roster']]
pressure=[]
for k,motion in enumerate(data['motion']):
    if k:
        for n,p in enumerate(roots):
            for axis in range(2): p[axis]+=motion[6*n+axis]*dt
    if k%6==0 and k//6 in (79,94,95,108,111,121,122):
        tick=k//6
        d=math.dist(roots[i],roots[j])
        current=dict(tick=tick,s=tick/20,distance=d,support=roots[i].copy(),opponent=roots[j].copy(),
            actor=data['commands'][tick][i],actorView=data['eyes'][tick][i],
            defender=data['commands'][tick][j],defenderView=data['eyes'][tick][j])
        pressure.append(current)
        print('tick',tick,d,current['actor']['action'],current['actorView'][1]['age'],current['defenderView'][1]['age'])
def xyz(row,name,velocity=False):
    return [float(row[name+'_'+('v' if velocity else '')+axis]) for axis in 'xyz']
def delta(row,name):
    return [v*float(row['until'])*dt for v in xyz(row,name,True)]
def add(a,b):return [x+y for x,y in zip(a,b)]
retained=[]
endpoint=0
checked=0
for event,group in itertools.groupby(coords,lambda a:a['stock_actor']):
    byshoe=collections.defaultdict(list)
    for line in group:
        byshoe[line['actor'],line['side']].append(line)
    for (actor,shoe),rows in byshoe.items():
        assert len(rows)==19
        for a,b in zip(rows,rows[1:]):
            for name in ('ankle','toe','heel'):
                error=math.dist(add(xyz(a,name),delta(a,name)),xyz(b,name))
                endpoint=max(endpoint,error)
                checked+=1
            if int(a['held']):
                for label in ('anchor_x','anchor_y','anchor_yaw'):
                    assert a[label] and a[label]==b[label]
        anchor=lambda row:(row['anchor_x'],row['anchor_y'],row['anchor_yaw']) if int(row['held']) and float(row['until']) else None
        for key,block in itertools.groupby(rows,anchor):
            if key is None: continue
            seq=list(block)
            result=dict(stock=event,actor=actor,side=shoe,firstK=int(seq[0]['k']),lastK=int(seq[-1]['k']),
                 through=float(seq[-1]['until']),steps=len(seq),anchor=list(map(float,key)))
            for name in ('ankle','toe','heel'):
                start=xyz(seq[0],name)
                ends=[add(xyz(a,name),delta(a,name)) for a in seq]
                result[name+'PlanarFromFirst']=max(math.dist(start[:2],p[:2]) for p in ends)
            retained.append(result)
            print(event,actor,shoe,result['firstK'],result['lastK'],result['through'],result['toePlanarFromFirst'],result['heelPlanarFromFirst'])
        if event==actor:
            end=rows[-1]
            h=next(a for a in w['impacts'] if a['time']==float(end['stock_s']))
            for part in ('toe','heel'):
                m=next(a for a in h['markers'] if a['part']==part and a['side']==shoe)
                endpoint=max(endpoint,math.dist(add(xyz(end,part),delta(end,part)),[m['marker'][x] for x in 'xyz']))
                checked+=1
            if event=='home-10' and shoe=='Left':
                print('Home 10 toe on last incoming and event step',xyz(rows[-2],'toe',True),xyz(end,'toe',True))
assert endpoint<1e-12
print('marker endpoint checks',checked,'max error',endpoint)
for cut in w['cuts']:
    p=cut['measured']; h=next(a for a in w['impacts'] if a['time']==p['stockTime'])
    print('cut',p['stock'],p['segments'],'opposing marker',h['defender']['marker']['gap'],'request',h['defender']['action'])
archive=compressed(E/'feet/follow-through/traces.json.gz')
later=[]
for side,sideData in archive['sides'].items():
    for name,c in sideData['cases'].items():
        hits=c['hits']
        for follow in hits[1:]:
            later.append(dict(leg=side,case=name,first=hits[0],secondary=follow,lagMs=1000*(follow['time']-hits[0]['time'])))
            print('held secondary',side,name,later[-1]['lagMs'])
assert len(later)==2
out=dict(pressure=pressure,retained=retained,endpointComparisons=checked,maxError=endpoint,
         archivedLaterEventsOutsideProbe=later)
with (O/'inspection-check.json').open('x') as f: print(json.dumps(out,indent=2),file=f)
