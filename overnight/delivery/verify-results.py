"""Check the frozen readout against the original tapes, without engine calls.

Rebuild the seed-level estimates using independent reduction and write a small
index for case.mjs. Do not generate runs, alter labels, or re-fit anything.
"""
import csv, gzip, json, math, statistics
from collections import Counter, defaultdict
from pathlib import Path

D = Path(__file__).resolve().parent
def load(name):
    return json.loads((D / name).read_text())

def field(event, name):
    return event.get(name, '')

def near(a, b):
    assert math.isclose(a, b, abs_tol=1e-8), (a,b)

arms = ('reference','turf','forecast','both')
order = ('low', 'equal')
foot = Counter()
flow = Counter()
counts = Counter()
links = Counter()
opportunities = Counter()
future = defaultdict(dict)
openings = defaultdict(set)
prefixes = defaultdict(set)
samples = defaultdict(Counter)
support = {}
branch = defaultdict(Counter)
stats = {}
cross = defaultdict(Counter)
roster = load('confirmation.json')
results = load('confirmation-result.json')
strict = load('strict-result.json')
ref = load('recount.json')
rows = []
example = None
parity = Counter()

def make_index(t, r, path, c):
    e = t['events'][r['index']]
    rec = t['events'][r['receiveIndex']] if r['complete'] else {}
    record = dict(file=path.as_posix(), seed=t['seed'], opponent=t['opponent'], direction=t['direction'],
                  arm=t['arm'], team=e['team'], passer=e['player'], intended=field(e,'to'), choice=e['chosenAt'],
                  decision=e['decisionTick'], event=r['index'], time_s=e['time'], restart=r['restart'],
                  kick_x_m=e['position']['x'], kick_y_m=e['position']['y'], swing_mps=e['requested'],
                  ball_mps=e['speed'], post_tick=e['sampleTick'], post_x_m=e['after']['x'],
                  post_y_m=e['after']['y'], post_z_m=e['after']['z'], path_samples=len(e['path']))
    for name in ('foot','settled','power','signal','act'):
        sig = r[name]
        record[name+'_side'] = sig['side']
        record[name+'_time_s'] = field(sig,'time')
        record[name+'_player'] = field(sig,'player')
        record[name+'_event'] = sig.get('index',' '.join(map(str,sig.get('indices',[]))))
    stop = r.get('stop',{})
    record.update(stop=field(stop,'kind'), stop_s=field(stop,'time'), award=field(stop,'award'),
                  receive_event=field(r,'receiveIndex'), receive_x_m=rec.get('position',{}).get('x',''),
                  receive_y_m=rec.get('position',{}).get('y',''), nearest_m=field(rec,'nearest'))
    for k in ('loss','signalLoss','complete','retouch','clean','deflected','regain','lost','oneTouch','relay','open','metres','chainMetres'):
        record[k]=field(r,k)
    if c:
        record.update(changed=c['changed'], before_action=c['before']['action'], after_action=c['after']['action'])
        for s in ['before','after']:
            record[s+'_to']=field(c[s],'to')
            for axis in ['x','y']:
                record[s+'_meet_'+axis+'_m']=c[s].get('meet',{}).get(axis,'')
    return record

def short(c):
    return c['action']=='pass' and c['length']<=13

for folder in ['openings','stock','challenge-0','challenge-1']+['final-'+str(i) for i in range(4)]:
    held = folder.startswith('final-')
    for path in sorted((D/folder).glob('*.json.gz')):
        with gzip.open(path,'rt') as src:
            t=json.load(src)
        seed, opp, arm, sign = (t[k] for k in ('seed','opponent','arm','direction'))
        key=(seed,opp,sign)
        openings[key].add(t['opening'])
        if held:
            assert 'fork' not in t and sign==(1 if seed%4<2 else -1)
            assert t['seconds']==60 and t['until']==66
            parity[(sign,seed%2)]+=1
            prefixes[opp].add(t['opening'])
            assert arm not in future[key]
            future[key][arm]=t['minute']['eventHash']
        byKey={(c['player'],c['tick']):c for c in t.get('choices',[])}
        live = 'after' if arm in ('forecast','both') else 'before'
        if held:
            for c in byKey.values():
                p,q=c['before'],c['after']
                if arm in ('reference','turf'):
                    opportunities['changed']+=c['changed']
                    opportunities['action']+=p['action']!=q['action']
                    opportunities['toShort']+=short(q) and not short(p)
                    opportunities['fromShort']+=short(p) and not short(q)
                    opportunities['shortToShort']+=short(p) and short(q) and c['changed']
                    opportunities['toShortWithinPass']+=short(q) and not short(p) and p['action']=='pass'
                    opportunities['fromShortWithinPass']+=short(p) and not short(q) and q['action']=='pass'
                    opportunities['shortKept']+=short(p) and short(q)
                    opportunities['shortLostOther']+=short(p) and q['action']!='pass'
                    opportunities['shortWonOther']+=short(q) and p['action']!='pass'
                    if p['action']==q['action']=='pass' and p.get('to')==q.get('to') and p.get('meet') and q.get('meet'):
                        shift=math.dist([p['meet']['x'],p['meet']['y']],[q['meet']['x'],q['meet']['y']])
                        opportunities['sameMovedOverM']+=shift>1
                        opportunities['sameMovedShort']+=shift>1e-6 and short(p)
        if 'fork' in t:
            f=t['fork']
            group=branch[opp+('/+' if sign==1 else '/-')]
            group['fixtures']+=1
            group['eligible']+=f['eligible']
            if 'choice' in f:
                assert f['before']['prefix']==f['after']['prefix']
                b,a=f['before'],f['after']
                group['tested']+=1
                hit=int(b['executed'])+2*int(a['executed'])
                group[('neither','oldOnly','newOnly','both')[hit]]+=1
                if hit==3:
                    group['passes']+=b['plan']['action']==a['plan']['action']=='pass'
                    group['seed'+str(seed)]+=1
        for r in t['rows']:
            e=t['events'][r['index']]
            c=byKey.get((e['player'],e['chosenAt']))
            assert e['kind']=='strike' and e['action']=='pass' and e['requested']>0
            assert e['sampleTick']==e['decisionTick']+1
            assert all(math.isfinite(e['after'][i]) for i in 'xyz')
            assert all(i[0]>=e['sampleTick'] and len(i)==4 for i in e['path'])
            assert not (r['complete'] and r['loss'])
            rows.append(make_index(t,r,path.relative_to(D),c))
            if not held:
                continue
            assert c and c[live]['action']=='pass'
            assert r['index']==c['strike'] or r['index'] in c.get('furtherStrikes',[])
            links['extraInMinute']+=r['index']!=c['strike']
            links['emptyPath']+=len(e['path'])==0
            links['timedActIncludingContest']+=int(r['act'].get('time',math.inf)<=r['time']+4)
            links['passCommandPassiveFoot']+=r['foot'].get('kind')=='touch' and t['events'][r['foot']['index']].get('action')=='pass'
            fo, ac = r['foot']['side'],r['act']['side']
            counts['act_'+ac]+=1
            counts['foot_'+fo]+=1
            counts['settled_'+r['settled']['side']]+=1
            counts['actBeforeControl']+=r['act'].get('time',math.inf)<r['settled'].get('time',math.inf)
            counts['coincidentAtPass']+=int(r.get('coincident',False))
            counts['noActAwardedLoss']+=r['loss'] and ac!='opp'
            counts['oneTouchThenPass']+=r.get('oneTouch',False) and t['events'][r['act']['index']]['action']=='pass'
            if fo=='opp':
                foot['lost' if r['loss'] else 'regained' if r['regain'] else
                     ('grazeKept' if r['foot']['kind']=='touch' else 'otherKept') if ac in ('self','mate','joint') else ac]+=1
            if r['deflected']:
                flow['all']+=1
                flow['loss']+=r['loss']
                flow['completed']+=r['complete']
                flow['regain']+=r['regain']
                flow['kept']+=ac in ('self','mate','joint')
            if arm in ('turf','reference') and not c['changed'] and 'meet' in c['before'] and 'meet' in c['after']:
                a,b=c['before']['meet'],c['after']['meet']
                shift=math.hypot(a['x']-b['x'],a['y']-b['y'])
                if shift>1e-6:
                    opportunities['movedActual']+=1
                    intended=r['foot'].get('player')==c['before'].get('to')
                    if intended:
                        pos=t['events'][r['foot']['index']]['position']
                        old=math.hypot(pos['x']-a['x'],pos['y']-a['y'])
                        new=math.hypot(pos['x']-b['x'],pos['y']-b['y'])
                        opportunities['movedIntended']+=1
                        opportunities['newNearer']+=new<old
                        opportunities['newFarther']+=new>old
                        if not example or shift>example['shift']:
                            example=dict(file=path.name, event=r['index'], to=r['foot']['player'], player=e['player'],
                                shift=shift, actual=pos, before=a, after=b, oldError=old, newError=new, short=short(c['before']),
                                time=e['time'],speed=e['speed'],footTime=r['foot']['time'],complete=r['complete'],loss=r['loss'])
            if c[live]['action']=='pass':
                cat=cross[opp+'/'+arm]
                cat['released']+=1
                cat['short']+=short(c[live])
                cat['shortNextPass']+=short(c[live]) and r.get('relay',False)
                cat['shortTwoPasses']+=short(c[live]) and 'chainMetres' in r
                cat['shortNotReceived']+=short(c[live]) and not r['complete']
                cat['changed']+=c['changed']
            sample=samples[(seed,opp,arm,r['team'])]
            for item in ('loss','complete','metres','regain','retouch','clean'):
                sample[item]+=r[item]
            sample['oppFoot']+=fo=='opp'
            sample['passes']+=1
            sample['forward']+=max(r['metres'],0)
            sample['openMetres']+=r['metres'] if r.get('open') else 0

assert len(rows)==2366 and len(future)==32
assert all(len(v)==1 for v in openings.values())
assert len({k[0] for k in openings})==26
assert len({k[0] for k in future})==16
assert all(len(v)==16 for v in prefixes.values()) and set(parity.values())=={32}
assert all(set(v)==set(arms) for v in future.values())
assert sum(foot.values())==counts['foot_opp']
assert sum(v['released'] for v in cross.values())==ref['verified']
assert all(g['neither']+g['oldOnly']+g['newOnly']+g['both']==g['tested'] for g in branch.values())
stats.update(independent=26, prospective=16, pairedPhysically=len(future),
             distinctOpeningsByOpponent={k:len(v) for k,v in prefixes.items()},
             sameMinuteEventHashes={a+'-'+b:sum(v[a]==v[b] for v in future.values()) for a,b in
                        (('turf','reference'),('forecast','reference'),('both','turf'),('both','forecast'))},
             firstOpponentFoot=foot,deflections=flow,events=counts,links=links,baseInputs=opportunities,
             changedMeeting=example,branch=branch,shortActions=cross)
# Rebuild two-sided intervals directly from pass-level records.
# The independent recount verifies the labels and event times upstream.
checks=0
for result,t975 in ((results,2.132),(strict,2.201)):
    for opp in order:
        panel=result['panels'][opp]
        seeds=panel['seeds']
        assert len(seeds)==result['starts']
        for team in (0,1):
            allTeam=panel[str(team)]['primary']
            for arm in arms:
                seen=allTeam['counts'][arm]
                if result is results:
                    for fieldName,actual in ref['totals'][f'{opp}/{arm}/{team}'].items():
                        near(seen[fieldName],actual)
                for key in ('metres','loss','complete','passes','oppFoot','retouch','regain','openMetres','forward'):
                    near(seen[key],sum(samples[s,opp,arm,team][key] for s in seeds))
            for contrast in ('forecast-reference','both-turf'):
                left,right=contrast.split('-')
                comparisons=allTeam['contrasts'][contrast]
                for metric in ('loss','complete','oppFoot','metres','forward','openMetres'):
                    def estimate(drop=None):
                        def rate(arm):
                            sel=[samples[s,opp,arm,team] for s in seeds if s!=drop]
                            num=sum(m[metric] for m in sel)
                            return num/len(sel) if metric in ('metres','openMetres','forward') else 100*num/sum(m['passes'] for m in sel)
                        return rate(left)-rate(right)
                    est=estimate()
                    omit=[estimate(s) for s in seeds]
                    width=t975*math.sqrt(len(seeds)-1)*statistics.pstdev(omit)
                    reported=comparisons[metric]
                    for a,b in zip([est,est-width,est+width,min(omit),max(omit)],
                                   [reported['delta'],*reported['ci'],*reported['omit']]):
                        near(a,b)
                    checks+=1
                    if result is results and team==0 and metric in ('loss','metres'):
                        support[f'{opp}/{contrast}/{metric}']=dict(
                            lowOmission=seeds[omit.index(min(omit))],highOmission=seeds[omit.index(max(omit))])
stats.update(intervalsChecked=checks,extremeOmissions=support)
assert checks==96
keys=list(dict.fromkeys(k for r in rows for k in r))
with (D/'passes.csv').open('w',newline='') as dest:
    out=csv.DictWriter(dest,fieldnames=keys,lineterminator='\n')
    out.writeheader()
    out.writerows(rows)
(D/'audit.json').write_text(json.dumps(stats,indent=2,sort_keys=True)+'\n')
print(len(rows), 'pass records across 26 seeds including',ref['verified'],'confirmation releases.')
print(checks,'point estimates, paired intervals and leave-one-out ranges verified.')

