"""Describe the preselected panels by exposure count, never as independent repetitions."""
from pathlib import Path
import json,sys,hashlib,statistics
out=Path(__file__).resolve().parent
lab=Path('research/phase1/locomotion/pace')
sys.path.insert(0,str(lab))
from report import add,delta,recovery,totals
def get(path): return json.loads(path.read_text())
def put(path,obj):
    with path.open('x') as f:
        json.dump(obj,f,indent=2,allow_nan=False)
        f.write('\n')
def stats(x):
    return dict(n=len(x),min=min(x,default=None),median=statistics.median(x) if x else None,max=max(x,default=None))
def ratio(obj):
    for field,den in [('requested','planted'),('speed','steps'),('gapPerHorizon','decisions'),
                      ('intendedPointRate','decisions'),('tinyRequests','tinyGaps'),('smallCapped','smallSteps'),
                      ('smallChanges','smallSteps'),('capped','planted'),('changed','planted'),
                      ('fast','steps'),('atLimit','steps')]:
        obj[field+'Mean']=obj[field]/obj[den] if obj[den] else None
    return obj
freeze=get(out/'freeze.json')
dev=totals(out/'final-dev')
previous=get(out/'development-summary.json')
previous['active']['early']=dev['active']['early']
assert previous==dev
if not (out/'final-dev-summary.json').exists():put(out/'final-dev-summary.json',dev)
else:assert get(out/'final-dev-summary.json')==dev
panels=['validation','confirmation']
source=[get(out/(name+'-summary.json')) for name in panels]
for raw,name in zip(source,panels):
    assert totals(out/name)==raw
allrows=[get(file) for name in panels for file in sorted((out/name).rglob('[0-9]*.json'))]
assert { (p['seed'],p['direction']) for p in allrows }=={(i,d) for n in panels for i in freeze[n] for d in [-1,1]}
assert all(p['before']['commands']==p['after']['commands'] and p['law']=='approach' and p['seconds']==60 for p in allrows)
assert len(allrows)==16 and len({p['start'] for p in allrows})==16
scores={}
for k in ['raw1','quiet1','raw2','quiet2']:
    r={arm:add([g['speeds'][k][arm] for g in source]) for arm in ('stock','trial','paired','live')}
    scores[k]=r
    a,b,p=r['stock'],r['trial'],r['paired']
    assert a['eligible']==p['lost']+p['retained'] and b['eligible']==p['gained']+p['retained']
    r.update(retention=p['retained']/a['eligible'],fractionSlow=[m['slow']/m['windows'] for m in (a,b)],
             native=[m['back']/m['eligible'] for m in (a,b)])
mid=[]
for i in range(2):
    x=add([g['midpoints'][i] for g in source])
    rows=[r for p in allrows for r in p['midpoints'][i]['rows']]
    returned=[r for r in rows if r['base']['back']]
    times=[(r['timeBack']-r['earliest'])/20 for r in returned if r['timeBack']!=None and r['earliest']!=None]
    x.update(lead=stats(times),onlySupport=sum(r['support'] for r in returned),
             activeMovement=sum(r['base']['projection']!=r['trial']['projection'] for r in rows),
             activeMovementOnBack=sum(r['base']['projection']!=r['trial']['projection'] for r in returned),
             movingBefore=sum(r['initial']>=1 for r in returned),
             onset=stats([(r['timeBack']-r['t'])/20 for r in returned if r['timeBack'] is not None]))
    assert len(rows)==x['keys']==scores['quiet'+str(i+1)]['stock']['eligible']
    assert len(returned)==x['stock']==scores['quiet'+str(i+1)]['stock']['back']
    mid.append(x)
arms={}
for key in ['before','after','live']:
    parts=[p[key] for p in allrows]
    phys={k:(max if k.startswith('max') else sum)(p['physics'][k] for p in parts) for k in parts[0]['physics']}
    groups={m:ratio(add([p['directions'][m] for p in parts])) for m in parts[0]['directions']}
    arms[key]=dict(physics=phys,centre=add([p['centre'] for p in parts]),pace=groups)
    assert not phys['beyondFree'] and not phys['maxFlightAccel']
    assert sum(x['steps'] for x in groups.values())==len(parts)*60*120*20
assert all(arms['before']['pace'][k]['intendedPointRate']==arms['after']['pace'][k]['intendedPointRate'] for k in arms['before']['pace'])
marked=lambda p:dict(seed=p['seed'],sign=p['direction'])
support=add([p['offers']['counts'] for p in allrows])
supportLost=[dict(**marked(p),**r) for p in allrows for r in p['offers']['changes'] if r['old']['useful'] and not r['trial']['useful']]
assert len(supportLost)==support['usefulLost']
losses=[dict(**marked(p),**r) for p in allrows for r in p['probes']['recovery']]
paired=[r for r in losses if r['type']=='risk']
def matched(part):
    p=[r for r in part if 'trial' in r]
    def stats_arm(which):
        samples=[r[which] for r in p]
        return dict(**recovery(samples),turn=sum(x['turn']!=None for x in samples),
                    coastingEntry=sum(x['entry']!=None and x['frozen']!=None and x['frozen']<=x['entry'] for x in samples),
                    eligibleCue=sum(x['afterCue']!=None for x in samples),
                    entryTimes=stats([x['entry'] for x in samples if x['entry']!=None]))
    def changed(x):return 'firstChanged' in x and x['firstChanged']/120-x['time']<min(x['stock']['ends'],x['trial']['ends'])
    return dict(n=len(part),paired=len(p),stock=stats_arm('stock'),trial=stats_arm('trial'),
                changed=sum(changed(x) for x in p),changedBeforeEntry=sum('firstChanged' in r and r['stock']['entry']!=None
                    and r['firstChanged']/120-r['time']<r['stock']['entry'] for r in p),
                delay={k:delta(p,k) for k in ('entry','entry20','moved','turn')},
                lostAssisted=sum(r['stock']['assisted'] and not r['trial']['assisted'] for r in p),
                gainedAssisted=sum(r['trial']['assisted'] and not r['stock']['assisted'] for r in p))
defence=matched(paired)
effect=[r['response'] for r in paired if r.get('response')]
defence.update(losses=len(losses),already=sum(x['type']=='already' for x in losses),
               far=sum(x['type']=='far' for x in losses),freshCommands=len(effect),effectDelay=delta(effect,'first'),
               effectTime=stats([r['stock']['first'] for r in effect if r['stock']['first']!=None]))
live={}
for kind in ['loss','early']:
    group=[dict(**marked(p),time=p['active']['loss']['time'],**{k:v for k,v in p['active'][kind].items() if k!='time'})
           for p in allrows if p['active'].get(kind)]
    live[kind]=matched(group)
    live[kind]['newRequest']=sum('changedDecision' in x for x in group)
activepasses=[p['active']['stable'] for p in allrows if p['active'].get('stable')]
live['passes']=dict(n=len(activepasses),unchanged=sum((r['stock'] or {}).get('id')==(r['trial'] or {}).get('id') for r in activepasses),
                    sameTeamOther=sum(r['stock'] is not None and r['stock']['team']==r['release']['team'] and r['stock']['id']!=r['release']['id'] for r in activepasses),
                    none=sum(r['stock'] is None for r in activepasses),newRequest=sum('changedDecision' in r for r in activepasses))
free=[r for p in allrows for r in p['live']['losses']]
live['unmatched']=dict(losses=len(free),recovery=recovery([r['result'] for r in free if r['type']=='risk']),
                       offers=add([p['live']['offers'] for p in allrows]),
                       divergence=stats([p['live']['divergence']['decision']['tick']/20 for p in allrows if p['live']['divergence'].get('decision')]))
passes={k:add([r['passes'][k] for r in source]) for k in ('overall','stable')}
for k in ['skipped','sameStep']:passes[k]=sum(r['passes'][k] for r in source)
pre=[dict(**marked(p),**r) for p in allrows for r in p['probes']['passes'] if r['stock'] and r['sameFirst']]
passes['timeDifference']=stats([r['trial']['time']-r['stock']['time'] for r in pre])
passes['changedBeforeTouch']=sum('firstChanged' in r and r['firstChanged']/120<r['stock']['time'] for r in pre)
passes['stableTimeDifference']=stats([r['trial']['time']-r['stock']['time'] for r in pre if r['stable']])
result=dict(splits=panels,runs=len(allrows),seeds=sorted({p['seed'] for p in allrows}),scores=scores,midpoints=mid,
            arms=arms,offers=support,lossExamples=supportLost,defence=defence,passes=passes,live=live)
put(out/'held-out.json',result)
print('Reproduced both original panels. Signed runs',len(allrows),'losses',len(losses),'risk',len(paired),'passes',passes['overall']['n'])
print('Sustained loss',supportLost)
