"""Descriptive sensitivity checks. Nothing here is called from match()."""
from seal import *
from collections import Counter
from statistics import median
from math import hypot
def sensitivity(name,seq):
    a=read(OUT/(name+'-events.json'));tr=read(OUT/(name+'-trace.json'))
    sealed=load(name);es=sealed['events']
    assert tr['verified'] and a['hashes']==tr['identity']['hashes']
    checked(OUT/(name+'-choices.csv.gz'),tr['choices'])
    live=[r for r in seq if not r['dead']]
    def group(rs):
        wins=[r for r in rs if r['chosen']=='shoot']
        return dict(n=len(rs),considered=sum(r['targets']>0 for r in rs),wins=len(wins),shots=sum(r['nStrike'] for r in wins),
         home=sum(r['team']==0 for r in rs),targetChange=sum(r['switch'] for r in rs),
         actionChange=sum(r['chosen']!=r['alt'] for r in rs),pressureUnder3=sum(r['actualD']<3 for r in rs),
         medianAbsY=median(abs(r['y']) for r in rs) if rs else None,
         medianOpening=median(abs(52.5-r['x']*(1-2*r['team'])*(1 if r['tick']<54000 else -1))/r['range'] for r in rs) if rs else None)
    close=[r for r in live if r['range']<=20]
    extent=sealed['fixture']['pitch']['goalAreaWidth']/2
    assert extent==9.16
    bands={'within20':close,'lateralInside':[r for r in close if abs(r['y'])<=extent],
        'lateralOutside':[r for r in close if abs(r['y'])>extent],
        'postWidth':[r for r in close if abs(r['y'])<=3.66],
        'live':live,'all':seq}
    # This boundary ignores defensive deflections. It can count later own recoveries.
    # End immediately on any new clean entry, a stoppage, half or opposing control/strike.
    spells=[]
    for n,row in enumerate(a['entryRows']):
        start,j,q=row['t'],row['team'],row['arrival']
        end=2700 if start<2700 else 5400
        reason='half'
        cap=a['entryRows'][n+1]['arrival'] if n+1<len(a['entryRows']) else len(es)
        for ev in es[q+1:cap]:
            if ev['time']>=end:break
            if ev['kind'] not in ('touch','strike','control') or (ev['team']!=j and ev['kind'] in ('strike','control')):
                reason=ev['kind'];end=ev['time'];break
        if cap<len(es) and es[cap]['time']<end:end=es[cap]['time'];reason='nextEntry'
        rs=[r for r in live if r['team']==j and start<r['tick']/20<end]
        ids=[i for i in a['shotIndices'] if es[i]['team']==j and start<=es[i]['time']<end]
        spells.append(dict(i=q,team=j,until=end,reason=reason,near=sum(r['range']<=20 for r in rs),
           close15=sum(r['range']<=15 for r in rs),chosen=sum(r['chosen']=='shoot' for r in rs),releases=ids))
    planned=[(r['tick'],r['player'],r['chosen'],r['alt']) for r in seq if
             r['chosen']!=r['alt'] and 'shoot' in (r['chosen'],r['alt'])]
    restarts=[]
    for r in seq:
        if r['dead'] and r['chosen']=='shoot':
            i=next(i for i in reversed(range(len(es))) if es[i]['kind']=='restart' and es[i]['time']<=r['tick']/20)
            hit=next((k for k in range(i+1,len(es)) if es[k]['kind'] in ('touch','strike')),None)
            restarts.append(dict(tick=r['tick'],player=r['player'],start=i,kind=es[i]['restart'],next=hit,
                released=es[hit]['action'] if hit is not None else None))
    ids=[i for i in a['shotIndices']]
    streaks=[]
    # Coalesce repeated evaluations by team with at most a 4 s gap. This is a
    # count of clusters, not a claim that a team retained the ball throughout.
    for team in [0,1]:
        t=None
        for r in close:
            if r['team']!=team:continue
            if t is None or r['tick']-t>80 or (t<54000<=r['tick']):
                streaks.append(dict(team=team,start=r['tick'],choices=0,wins=0))
            s=streaks[-1];t=r['tick'];s['end']=t;s['choices']+=1;s['wins']+=int(r['chosen']=='shoot')
    compact=dict(entries=len(spells),near=sum(w['near']>0 for w in spells),
        close15=sum(w['close15']>0 for w in spells),chose=sum(w['chosen']>0 for w in spells),
        released=sum(bool(w['releases']) for w in spells),shots=sum(len(w['releases']) for w in spells))
    result=dict(geometry={k:group(v) for k,v in bands.items()},changesToOrFromShoot=planned,
        changedActions=Counter(r['chosen']+'->'+r['alt'] for r in live if r['chosen']!=r['alt']),
        deadShots=restarts,strict=read(OUT/(name+'-checks.json'))['entrySummary'],loose=compact,looseWindows=spells,
        clusters=len(streaks),overTime=streaks)
    print(name,result['geometry']['lateralInside'],result['geometry']['lateralOutside'])
    print('looser',compact,'clusters',len(streaks),'alt',planned,'changes',result['changedActions'],'dead shots',restarts)
    return result
