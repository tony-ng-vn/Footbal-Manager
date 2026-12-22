"""Second pass over compact CSV and the exact original event stream, without simulation."""
import csv, sys, io, statistics, math
from collections import Counter
from seal import *
from audit import measure, compare, in_window, radius, box, PHYSICAL
def rows(which):
    raw=gzip.decompress((OUT/(which+'-choices.csv.gz')).read_bytes()).decode('ascii')
    for r in csv.DictReader(io.StringIO(raw)):
        for k in ['tick','dead','box','realBox','targets','switch','firstCmd','lastCmd','nCmd','nTouch','nStrike','releaseIndex']:
            r[k]=int(r[k]) if r[k] else None
        for k in ['x','y','age','range','realRange','pressure','seenD','actualD','bestShot','shotBenefit','shotCost','shotRisk','value','pass','carry']:
            r[k]=float(r[k]) if r[k] else None
        r['team']=int(r['player'].startswith('away-'))
        yield r

def moving_windows(choices,audit,tape):
    # Follow a clean entry until the first opposing impulse, whistle or period cut.
    # For exclusive assignment reset also on the next clean midfield entry.
    entries=audit['entryRows']
    results=[]
    for n,row in enumerate(entries):
        j=row['team'];q=row['arrival'];t=row['t']
        cut=2700 if t<2700 else 5400
        cap=entries[n+1]['arrival'] if n+1<len(entries) else len(tape)
        stop='half'
        for v in tape[q+1:cap]:
            if v['time']>=cut:break
            if v['kind'] not in ('strike','touch','control'):
                cut=v['time'];stop=v['kind'];break
            if v['kind'] in PHYSICAL and v['team']!=j:
                cut=v['time'];stop='opponent';break
        if cap<len(tape) and tape[cap]['time']<cut:
            cut=tape[cap]['time'];stop='nextEntry'
        frame=[r for r in choices if r['team']==j and not r['dead'] and t<r['tick']/20<cut]
        impacts=[i for i in audit['shotIndices'] if t<=tape[i]['time']<cut and tape[i]['team']==j]
        results.append(dict(i=q,team=j,first=t,last=cut,reason=stop,choices=len(frame),close=sum(r['range']<=20 for r in frame),
           box=sum(r['box'] for r in frame),selected=[r['tick'] for r in frame if r['chosen']=='shoot'],strikes=impacts))
    return results
def one_trace(tr,seq,es):
    a=tr['example']
    tick=a['tick'];p=a['id'];t=tick/20
    ordering=sorted((r for r in seq if r['targets'] and not r['dead']),key=lambda r:(r['chosen']!='shoot',r['range'],r['tick'],r['player']))
    assert (p,tick)==(ordering[0]['player'],ordering[0]['tick'])
    first=next(r for r in seq if r['player']==p and r['tick']==tick)
    nxt=next((r for r in seq if r['player']==p and r['tick']>tick),None)
    prev=[i for i,e in enumerate(es) if e['kind'] in PHYSICAL and e['time']<t]
    later=[i for i,e in enumerate(es) if e['kind'] in PHYSICAL and e['time']>=t]
    def pick_event(i):return dict(i=i,**es[i])
    res=dict(first=first,next=nxt,previousHit=pick_event(prev[-1]) if prev else None,
             nextHits=[pick_event(i) for i in later[:4]])
    if 'firstInterruption' in a and nxt is not None and a['firstInterruption']['tick']==nxt['tick']:
        at=a['firstInterruption']
        res.update(dticks=nxt['tick']-tick,realMotion=math.dist(a['trueBall'],at['ball']),
          privateMotion4dp=math.dist(a['ball'],[nxt['x'],nxt['y']]),bothFresh=not first['age'] and not nxt['age'],
          otherEvents=[dict(i=i,**e) for i,e in enumerate(es) if t<=e['time']<nxt['tick']/20])
    return res

def summary(group):
    s=[r for r in group if r['chosen']=='shoot']
    return dict(choices=len(group),considered=sum(bool(r['targets']) for r in group),
      targets=sum(r['targets'] for r in group),chosen=len(s),commanded=sum(bool(r['nCmd']) for r in s),
      commandTicks=sum(r['nCmd'] for r in s),shotTouches=sum(r['nTouch'] for r in s),shotStrikes=sum(r['nStrike'] for r in s),
      plansWithStrike=sum(bool(r['nStrike']) for r in s),otherWinners=Counter(r['chosen'] for r in group if r['chosen']!='shoot'),
      wouldSwitch=sum(r['switch'] for r in group),wouldGainShot=sum(r['alt']=='shoot' and r['chosen']!='shoot' for r in group),
      wouldLoseShot=sum(r['alt']!='shoot' for r in s),shotBestBeforeCosts=sum(r['preCost']=='shoot' for r in group),
      shotBestBeforeRisk=sum(r['preRisk']=='shoot' for r in group),staleBall=sum(bool(r['age']) for r in group))
def positive(r):return r['nStrike'] and r['chosen']=='shoot'
def detail(group):
    s=[r for r in group if r['targets']]
    strike=[r for r in group if positive(r)]
    return dict(n=len(group),evaluations=len(s),wins=sum(r['chosen']=='shoot' for r in s),
      releases=len(strike),releasedWithRealRivalUnder3=sum(r['actualD']<3 for r in strike),
      releasedWithPrivatePressure=sum(r['pressure']>0 for r in strike),
      uniquePlayers=len({r['player'] for r in group}),decisionsWithBallControl=sum(r['ctrl']==r['player'] for r in group),
      decisionsWithDifferentControl=sum(bool(r['ctrl']) and r['ctrl']!=r['player'] for r in group),
      medianGoalRange=statistics.median(r['range'] for r in group) if group else None,
      medianBestShotRisk=statistics.median(r['shotRisk'] for r in s) if s else None,
      decisionsBeforeRiskToLoss=Counter(r['chosen'] for r in s if r['preRisk']=='shoot' and r['chosen']!='shoot'),
      decisionsBeforeRiskToWin=sum(r['preRisk']!='shoot' and r['chosen']=='shoot' for r in s),
      alternatives=Counter(r['chosen'] for r in s), angleExcluded=Counter(r['chosen'] for r in group if not r['targets']))
def independent(which):
    g=load(which);es=g['events'];a=read(OUT/(which+'-events.json'))
    assert measure(g)=={k:v for k,v in a.items() if k!='pair'}
    if 'pair' in a: assert a['pair']==compare()
    tr=read(OUT/(which+'-trace.json'))
    assert tr['verified'] and tr['identity']['hashes']==a['hashes']
    assert tr['base']==BASE and tr['patch']==PATCH and tr['node']=='v24.13.0'
    checked(HERE/'probe.mjs',tr['probe']);checked(OUT/'observer.diff',tr['edits'])
    checked(OUT/(which+'-choices.csv.gz'),tr['choices'])
    seq=list(rows(which));live=[r for r in seq if not r['dead']]
    assert len(seq)==len({(r['tick'],r['player']) for r in seq})
    assert all(a['tick']<=b['tick'] for a,b in zip(seq,seq[1:]))
    represented=set()
    for r in seq:
        t=r['tick'];j=r['team']
        assert 0<=t<108000 and r['targets'] in (0,1,5)
        x=r['x']*(1-2*j)*(1 if t<54000 else -1)
        assert abs(math.hypot(52.5-x,r['y'])-r['range'])<.00013
        assert bool(r['targets'])==(r['bestShot'] is not None)
        if abs(abs(52.5-x)/r['range']-.15)>.0001:
            assert (abs(52.5-x)/r['range']>.15)==bool(r['targets'])
        if r['targets']:
            assert abs(r['shotBenefit']-r['shotCost']-5*r['shotRisk']-r['bestShot'])<.00041
        candidates={k:r[v] for k,v in [('shoot','bestShot'),('pass','pass'),('carry','carry')] if r[v] is not None}
        if candidates:
            assert candidates[r['chosen']]==r['value']==max(candidates.values())
        else:assert r['chosen']=='pass'
        if r['nCmd']:
            assert t<=r['firstCmd']<=r['lastCmd']<108000 and r['nCmd']<=r['lastCmd']-r['firstCmd']+1
        if r['nStrike']:
            i=r['releaseIndex'];e=es[i]
            assert e['kind']=='strike' and e['player']==r['player'] and e['action']==r['chosen'] and i not in represented
            assert r['firstCmd']<=e['decisionTick']<=r['lastCmd']
            represented.add(i)
        else:assert r['releaseIndex'] is None
    assert sum(r['nCmd'] for r in seq)==tr['checks']['commandTicks']
    assert sum(r['nTouch'] for r in seq)==tr['physical']['touch_command']
    assert sum(r['nStrike'] for r in seq)==tr['physical']['strike_command']
    assert [r['releaseIndex'] for r in seq if positive(r)]==a['shotIndices'] or sorted(r['releaseIndex'] for r in seq if positive(r))==a['shotIndices']
    # A wrong join confuses when an aim won with when the ball left.
    bad=0
    for h in tr['shots']+tr['entryInfo']:
        e=es[h['index']]
        assert (e['decisionTick'],e['player'],e['action'],e['kind'])==(h['tick'],h['player'],h['action'],h['kind'])
        assert h['step']==6*h['tick']+h['substep'] and 0<=h['substep']<6 and 0<=h['fraction']<=1
        assert abs((h['step']+h['fraction'])/120-e['time'])<1e-10
        if h['action']=='shoot' and h['kind']=='strike':
            assert h['boot']>0 and h['prepared'] and h['command']>0
            bad+=int(not in_window(e['time'],h['chosenAt']))
    for team in [None,0,1]:
        rs=[r for r in seq if team is None or team==r['team']]
        gr=tr['all'] if team is None else tr['bySide'][team]
        bins={'all':rs,'live':[r for r in rs if not r['dead']],'restart':[r for r in rs if r['dead']]}
        for k in [15,20,25]:bins['within'+str(k)]=[r for r in bins['live'] if r['range']<=k]
        for k,key in [('physicalWithin20','realRange'),('box','box'),('physicalBox','realBox')]:
            bins[k]=[r for r in bins['live'] if (r[key]<=20 if key=='realRange' else r[key])]
        for k,v in bins.items():
            for field,value in summary(v).items():
                assert gr[k][field]==value,(team,k,field,value,gr[k][field])
    spells=moving_windows(seq,a,es)
    arrivals=len(spells)
    link=dict(entries=arrivals,entryClose=sum(w['close']>0 for w in spells),entryBox=sum(w['box']>0 for w in spells),
        entryShotPlan=sum(bool(w['selected']) for w in spells),entryShotImpact=sum(bool(w['strikes']) for w in spells),
        choicesWithin20=sum(w['close'] for w in spells),shotSelections=sum(len(w['selected']) for w in spells),
        shots=sum(len(w['strikes']) for w in spells),endReason=Counter(w['reason'] for w in spells))
    slices={'live20':[r for r in live if r['range']<=20],'live15':[r for r in live if r['range']<=15],
      'live15to20':[r for r in live if 15<r['range']<=20],'live25':[r for r in live if r['range']<=25],
      'allLive':[r for r in live],'liveBox':[r for r in live if r['box']]}
    example=one_trace(tr,seq,es)
    if which=='index':
        assert example['bothFresh'] and example['dticks']<7 and example['realMotion']>.7 and example['privateMotion4dp']>.7001
        assert not any(e['kind'] in PHYSICAL for e in example['otherEvents'])
    result=dict(name=which,rows=len(seq),verified=True,wrongChoiceClockMisses=bad,shotCount=len(a['shotIndices']),
        within={k:detail(v) for k,v in slices.items()},entrySummary=link,entryWindows=spells,example=example)
    print(which,'wrong clock misses',bad,'/',len(a['shotIndices']),link)
    print('20m',result['within']['live20'])
    print('15-20m',result['within']['live15to20'])
    return result
def freeze():
    assert not (OUT/'repeat-events.json').exists()
    names=['PROTOCOL.md','PREDICTIONS.md','observer.diff']+[a+'-'+b for a in ['comparison','index'] for b in ['events.json','trace.json','choices.csv.gz','checks.json','sensitivity.json']]
    files={n:digest(OUT/n) for n in names}
    files.update({'source/'+p.name:digest(p) for p in sorted(HERE.iterdir()) if p.is_file() and p.name!='bundle.py'})
    save('frozen.json',dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),files=files))
    print('Pre-repeat freeze',digest(OUT/'frozen.json'))
if __name__=='__main__':
    preflight()
    task=sys.argv[1]
    if task=='freeze':freeze()
    elif task=='sensitivity':
        from sensitivity import sensitivity
        name=sys.argv[2]
        save(name+'-sensitivity.json',sensitivity(name,list(rows(name))))
    elif task=='verify':
        from sensitivity import sensitivity
        for w in GAMES:
            assert independent(w)==read(OUT/(w+'-checks.json'))
            assert sensitivity(w,list(rows(w)))==read(OUT/(w+'-sensitivity.json'))
        print('All event, command, ranking and trace checks reproduced.')
    else:
        result=independent(task)
        save(task+'-checks.json',result)
