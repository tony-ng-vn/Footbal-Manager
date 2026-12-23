"""Convert the frozen records to small, readable event and impulse ledgers. No simulation."""
from pathlib import Path
from collections import Counter,defaultdict
import csv,os,json,math,gzip,sys
O=Path(__file__).resolve().parent
def gz(name):return json.load(gzip.open(O/(name+'.json.gz')))
def read(name):return json.loads((O/(name+'.json')).read_text())
def csvfile(name,rows):
    with (Path(sys.argv[1])/(name+'.csv')).open('x',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
def vec(x):return ' '.join(str(x[k]) for k in 'xyz')
def length(v):return math.sqrt(sum(z*z for z in v.values()))
def first_hit(h):return '/'.join([h['player'],h['side'],h['part']])
def clock(e):return dict(tick=e['k']//6,substep=e['k']%6,k=e['k'],fraction=e['fraction'],time_s=e['time'])
def position(e):return dict(bottom_z_m=e['incident']['position']['z'],incident_m_s=vec(e['incident']['velocity']),exit_m_s=vec(e['outgoing']['velocity']),spin_rad_s=vec(e['outgoing']['spin']))
history=gz('results/history')['records']
ledger=read('results/ledger')['reports']
skin=gz('results/skin')
events=[]
loads=[]
contacts=[]
bytime=[]
for r,w in zip(history,ledger,strict=True):
    name=r['id']
    assert w['id']==name and not r['stop']
    cut=r['oldFault']['time'] if r['oldFault'] else math.inf
    for i,h in enumerate(r['old']):
        status='before original cutoff' if h['time']<cut-1e-12 else 'at original boundary' if abs(h['time']-cut)<1e-12 else 'diagnostic tail'
        events.append(dict(case=name,model='original applied shoe',event=i,**clock(h),kind=first_hit(h),status=status,gap_mm=1000*h['gap'],**position(h)))
    hi=0
    for i,e in enumerate(r['events']):
        c=e['contacts'][0]
        isshoe=c['name']!='pitch'
        gap=1000*(e['gaps'][e['labels'].index(c['name'])] if isshoe else e['incident']['position']['z'])
        events.append(dict(case=name,model='candidate',event=i,**clock(e),kind=c['name'],status='marker path',gap_mm=gap,**position(e)))
        if isshoe:
            h=r['hits'][hi]
            assert h['time']==e['time']
            sample=w['shoe'][hi]
            mesh=next(s for s in skin if s['id']==name and s['index']==hi)
            contacts.append(dict(case=name,number=hi+1,**clock(e),marker=c['name'],distance_mm=165+gap,skin_gap_mm=mesh['skin'],normal=vec(c['normal']),
              shoe_m_s=vec(c['velocity']),approach=c['approach'],free_m_s=c['freeRate'],reset_m_s=c['resetRate'],outward_m_s=c['prescribed'],
              one_ns_m_s=sample['ns'],one_us_m_s=sample['us'],opening_to_next_mm=1000*sample['maxGapToNext'] if hi+1<len(r['hits']) else None,
              next_after_ms=1000*(r['hits'][hi+1]['time']-h['time']) if hi+1<len(r['hits']) else None,
              impulse_free_Ns=vec(c['impulse']),impulse_total_Ns=vec(c['totalImpulse']),free_shoe_m_s=vec(c['free']),
              pressure_Ns=c['pressure'],reset_J=c['reset'],pressure_J=c['extra'],motor_J=e['motorWork'],boundary_J=e['boundaryWork'],
              required_positive_J=c['required'],allowance_J=c['allowance'],ball_gain_J=e['ballGain'],contact_work_J=e['work'],balance_J=e['residual']))
            hi+=1
        for phase in ['compression','release','induced:compression','induced:release','support','supportInduced','bearing','bearingInduced','recovery','reaction','reactionInduced']:
            part=phase.split(':')[-1]
            for s in e['contacts']:
                if part not in s:continue
                if part in ['compression','release'] and bool(s.get('induced'))!=phase.startswith('induced:'):continue
                m=s[part]
                loads.append(dict(case=name,event=i,**clock(e),stage=phase,marker=s['name'],before_m_s=m['before'],after_m_s=m['after'],
                    load_Ns=m['load'],shear_Ns=m['grip'],shear_cap_Ns=m['limit'],impulse_Ns=vec(m['impulse']),budget_J=m['budget'],
                    normal_J=m['normalWork'],friction_J=m['frictionWork']))
    assert hi==len(r['hits'])
for dest,values in [('timeline',events),('shoe',contacts),('phases',loads)]:
    csvfile(dest,values)
    print(dest,len(values))
# A second accounting screen. Does one marker step spend the same shoe
# budget twice through two or more entries of the same physical foot?
audit=[]
def aggregate(family,name,events):
    store=defaultdict(list)
    for e in events:
        if e['fault']:continue
        for c in e['contacts']:
            if not c['inverse']:continue
            marker=c['name'].rsplit('/',1)[0]
            store[e['k'],marker].append(c)
    for (step,marker),cs in store.items():
        paid=sum(c['required'] for c in cs)
        limit=max(c['allowance'] for c in cs)
        ratio=paid/limit if limit else 0 if not paid else math.inf
        support=sum(c['pressure'] for c in cs)
        capacity=max(c['momentum'] for c in cs)
        audit.append(dict(family=family,name=name,k=step,marker=marker,contacts=len(cs),paid=paid,limit=limit,ratio=ratio,pressure=support,momentum=capacity))
for r in history:aggregate('archive',r['id'],r['events'])
for group in read('freeze')['groups']:
    for r in gz('fresh/'+group)['rows']:
        for arm,x in r['arms'].items():
            aggregate('fresh',str(r['key'])+'/'+r['side']+'/'+arm,x['events'])
for kind in ['archive','fresh']:
    rows=[r for r in audit if r['family']==kind]
    print(kind,'shoe steps',len(rows),'repeat',sum(r['contacts']>1 for r in rows),'over',sum(r['paid']>r['limit']+1e-9 or r['pressure']>r['momentum']+1e-9 for r in rows),'maximum',max(rows,key=lambda x:x['ratio']))
for family in ['results','fresh']:
    for kind in (['timing','encounter'] if family=='results' else ['solo','pair','angle']):
        rows=[]
        for f in sorted((O/family).glob(kind+'-*.json.gz')):
            for v in json.load(gzip.open(f))['rows']:
                for k,r in v['arms'].items():
                    if 'ledger' not in r['now']:continue
                    for event in r['now']['ledger']['at']:
                        if event[3]:continue
                        for actor in event[2]:
                            if actor!='pitch':rows.append((f.name,v['key'],v['side'],k,event[0],actor.rsplit('/',1)[0]))
        repeats=Counter(rows)
        print(family,kind,'n',len(rows),'multi-onset same foot within one sample',sum(v>1 for v in repeats.values()),'max',max(repeats.values(),default=0))
csvfile('driver',audit)
for key in ['near/fixed/Right','9867857/chosen/Right','9867857/chosen/Left','9867859/chosen/Right','9868816-Right-active']:
    r=next(q for q in history if q['id']==key)
    print(key,'old times',' '.join(f"{x['time']:.6f}" for x in r['old']),'old deepest',max(-h['gap'] for h in r['old'])*1000)
# Summarise diagnostic issues without allowing a marker score after a veto.
for f in ['results/timing-controls','results/timing-broad','results/encounter-broad','results/encounter-validation']:
    rows=gz(f)['rows']
    for r in rows:
        for k,x in r['arms'].items():
            if r['side']=='Right' and x['now']['stop'] and x['now']['stop']['reason']=='driver work budget':
                c=x['now']['ledger']['fault']['contacts'][0]
                print('drive failure',r['key'],k,c['required'],c['allowance'])
            if r['side']=='Right' and r['key'] in [9867859,9868512] and k in ['opposite','chosen']:
                print('control',r['key'],k,x['old']['invalid'],x['now']['stop'],x['now'].get('B',{}).get('min'),x['now']['seq'])
