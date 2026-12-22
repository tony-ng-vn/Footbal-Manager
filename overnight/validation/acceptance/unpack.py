"""Summarize all scored contexts and actual contact exposure, without replaying any match."""
from collections import Counter
from pathlib import Path
import gzip
import json
import csv

A=Path(__file__).resolve().parent
p=json.loads((A/'panel.json').read_text())
bySide={}
short=[]
def both(log):
    h=log['history']
    return h['positive']['command'],h['positive']['moved'],h['positive']['cm'],h['positive']['wrongStock']
rows=[]
for file in sorted((A/'data').glob('measure-*.json.gz')):
    with gzip.open(file,'rt') as g: rows.append(json.load(g))
assert len(rows)==48
for side in ['stock','joint']:
    o=Counter()
    own=[]
    goals=[]
    first=None
    for trial in rows:
        r=trial[side]
        key=r['key']
        h=r['history']
        t=r['events']
        if not first and trial['first']['cause']=='line':
            trigger=trial['first']['command']
            first=dict(key=key,first=trial['first'],obs=next(a for a in h['altered'] if a['tick']==trigger['tick'] and a['id']==trigger['id']))
        for i,e in enumerate(t):
            if e['kind']=='goal':
                goals.append(dict(key=key,first=trial['first'],index=i,goal=e,lead=t[max(0,i-4):i]))
        touches=[(i,e) for i,e in enumerate(t) if e['kind'] in ('strike','touch')]
        same_tick_set=set()
        next_touches=set()
        for a in h['altered']:
            o['switch']+=1
            o['tied']+=a['s']['sign']==0
            o['below']+=a['s']['sign']<0
            o['local']+=a['local']
            o['retreat']+=a['override']
            o['maskedButChanged']+=a['changed'] and (a['local'] or a['override'])
            if not a.get('step'):continue
            immediate=[(i,e) for i,e in touches if e['decisionTick']==a['tick']]
            for i,e in immediate:
                same_tick_set.add(i)
                if e['player']==a['id']:
                    own.append(dict(key=key,actor=a['id'],i=i,event=e,step=a['step']))
            o['sameTickChanged']+=a['step']['changedContact']
            o['nextLinked']+=a['own'] is not None
            if a['own'] is not None:next_touches.add(a['own'])
        o['immediateDistinct']+=len(same_tick_set)
        o['ownLaterDistinct']+=len(next_touches)
        o['ownLaterStrikes']+=sum(t[i]['kind']=='strike' for i in next_touches)
        for slot in ('ground','air','landing','rebound'):
            o[slot]+=r['mechanics'][slot]['calls']
            o[slot+'Different']+=r['mechanics'][slot]['changed']
    bySide[side]=dict(counts=o,ownCount=len(own),own=own,goals=goals,firstLine=first)
for trial,context in zip(rows,p['contexts'],strict=True):
    assert context['key']==trial['key']
    record=dict(seed=trial['seed'],opponent=trial['opponent'],direction=trial['direction'],
                first=context['first'],split=context['split'],firstDifferentIdentity=context['firstOrder'])
    for s in ['stock','joint']:
        log=trial[s]
        t=context[s]
        for k,v in t.items():
            record[s+'_'+k]='-'.join(map(str,v)) if isinstance(v,list) else v
        for k,v in zip(('command','moved','cm','incorrectOld'),both(log),strict=True):
            record[s+'_'+k]=v
        record[s+'_assistedDenominator']=t['chances']
    short.append(record)
with (A/'contexts.csv').open('x',newline='') as out:
    writer=csv.DictWriter(out,fieldnames=list(short[0]))
    writer.writeheader()
    writer.writerows(short)
with (A/'exposure.json').open('x') as dst:
    print(json.dumps(bySide,indent=2),file=dst)
for s,item in bySide.items():
    first=item['firstLine']
    print(s,item['counts'],'own',item['ownCount'],'goals',[(x['key'],x['goal']['time']) for x in item['goals']])
    print(first['key'],first['first']['at'],first['obs']['id'],first['obs']['targetDistance'],first['obs'].get('step',{}).get('d'))
for k,c in p['byPlan'].items():
    print(k,c['screen'],c['matched'])
    for s in ['stock','joint']:
        r=c[s]
        print(s,r['nextDifferent'],r['old'])
for k,c in p['byCell'].items():
    print(k, c['causes'],[(s,c[s]['all']['n'],c[s]['all']['wrongStock'],c[s]['all']['excess'],c[s]['all']['command'],c[s]['all']['cm'],c[s]['sameTickWithContact']) for s in ['stock','joint']])
print('Matched',p['overall']['matched'])
print('Seeds',[(k,v['stock']['all']['wrongStock'],v['joint']['all']['wrongStock']) for k,v in p['bySeed'].items()])
