"""Post-seal explanation of differences. No scoring changes."""
from collections import Counter
from pathlib import Path
import csv,gzip,json
C=Path(__file__).resolve().parent
schedule=json.loads((C/'freeze.json').read_text())['schedule']
def groups():
    for group,g in schedule.items():
        for part in range(g['batches']):
            rows=[json.loads(r) for r in gzip.open(C/'fresh'/f'{group}-{part}.jsonl.gz')]
            for i in range(0,len(rows),2):
                pair=rows[i:i+2]
                for condition in pair[0]['cases']:
                    yield group,condition,pair
def took(p):
    return p.get('tick') if p['status']=='launch' else None
def status(p):
    return str(p.get('tick','')) if p['status']=='launch' else p['status']
def slim(q):
    m=q['marker']
    return dict(A=status(q['A']) if 'A' in q else None,B=status(q['B']) if 'B' in q else None,
                sequence=m['seq'],ms=[round(e['time']*1000,6) for e in m['events']],
                side=q['shoe']['first'].get('name'),gap=q['shoe']['mm'],
                cut=q['cut'],through=m.get('through'),clean=q['clean'])
def example(rows):
    data=[]
    for r in rows:
        c=r['arms']
        out={'rival':slim(r['rival'])}
        for label,b in c.items():
            p=b['pair']
            out[label]=dict(pair=slim(p),solo=slim(b['solo']),metrics=b['metrics'],decisions=p['A']['log'])
        data.append(out)
    return data
witnesses={}
primary=Counter()
disparities=[]
differences=[]
changed=[]
decisions=Counter()
for group,condition,pair in groups():
    key=pair[0]['key']
    r=[x['cases'][condition] for x in pair]
    def branches(label):return [x['arms'][label] for x in r]
    def yes(label,field):return all(w['metrics'][field] for w in branches(label))
    def code(label):return '/'.join(status(w['pair']['A']) for w in branches(label))
    def save(label):
        if label not in witnesses:witnesses[label]=dict(key=key,condition=condition,rows=example(r))
    x,y=yes('chosen','pressure'),yes('retry','pressure')
    if group in ['ordinary','wide']:
        f=yes('fixed','pressure')
        c=branches('chosen')[0]['pair']
        k=branches('retry')[0]['pair']
        decisions[code('chosen')+' vs '+code('retry')]+=1
        if x and not f:
            primary['privateOnlyFixed']+=1
            primary['recoveredByRetry']+=y
            primary['alsoFixed5']+=yes('once5','pressure')
            primary['onlyOnRefusal']+=yes('fixed','refused')
        if f and not x:primary['fixedOnly']+=1
        if x and not y:save('privateOnly')
        if y and not x:save('retryOnly')
        if y and x:save('samePositive')
        if y and x and not f:save('rescued')
        if yes('chosen','activeThreat') and yes('chosen','legacySolo') and all(
                w['pair']['marker']['clean'] and w['pair']['marker']['first']=='B'
                and w['pair']['B']['frozen']['credit'] and took(w['pair']['A'])==took(w['solo']['A'])
                for w in branches('chosen')):
            primary['deliberateOpponentFirstAgainstSolo']+=1
            save('threat')
        if all(w['pair']['clean'] and w['pair']['marker']['first']=='B' and w['pair']['B']['frozen']['credit']
               for w in branches('chosen')):
            save('credibleThreat')
            primary['strictOpponentCredit']+=1
        if all(w['pair']['clean'] and w['pair']['marker']['first']=='A' and w['pair']['A']['frozen']['credit']
               for w in branches('chosen')):
            save('cleanA')
        if any(w['pair']['marker']['stop'] for w in branches('chosen')):save('earlyStop')
        if any(w['pair']['shoe']['state']=='other body' for w in branches('chosen')):save('body')
        if any(w['pair']['shoe']['state']=='wrong foot or player' for w in branches('chosen')):save('wrong')
        if any((w['pair']['marker']['chord'] or {}).get('reason')=='missed residual entry'
               for w in branches('chosen')):save('residual')
        if any(w['pair']['A']['closed']>0 for w in branches('retry')):primary['gatedDraws']+=1
        a,b=took(c['A']),took(k['A'])
        label=('earlier' if a<b else 'later' if a>b else 'same') if a!=None and b!=None else (
            'neither' if a==b else 'onlyRetry' if a==None else 'onlyPrivate')
        primary[label]+=1
        primary['allTimingsSymmetric']+=all(code(lbl).split('/')[0]==code(lbl).split('/')[1]
                                            for lbl in ['chosen','retry'])
        for alt in ['fixed','retry','once5','retry5','jitter']:
            for field in ['pressure','legacyUseful','legacyFirst','legacySolo','compatible','clear','long']:
                if yes('chosen',field)==yes(alt,field):continue
                w=branches(alt)[0]['pair']
                differences.append(dict(key=key,group=group,alt=alt,field=field,direction='gain' if yes('chosen',field) else 'loss',
                                        chosen=code('chosen'),alternative=code(alt),fixed=code('fixed'),retry=code('retry'),
                                        chosenFirst=c['marker']['first'],alternativeFirst=w['marker']['first'],
                                        chosenCut=(c['cut'] or {}).get('reason'),alternativeCut=(w['cut'] or {}).get('reason'),
                                        chosenMm=c['shoe']['mm'],alternativeMm=w['shoe']['mm']))
    elif condition in ('late','blind','faster','slower'):
        orig=[s['cases']['original'] for s in pair]
        moved=all(s['cues']['moved'] for s in r)
        action='/'.join(status(s['arms']['chosen']['pair']['A']) for s in orig)
        before=all(s['arms']['chosen']['metrics']['pressure'] for s in orig)
        baseRetry=all(s['arms']['retry']['metrics']['pressure'] for s in orig)
        changed.append(dict(key=key,condition=condition,base=action,private=code('chosen'),
                            retry=code('retry'),moved=int(moved),chosenBase=int(before),clockBase=int(baseRetry),
                            chosen=int(x),clock=int(y),chosenSolo=int(yes('chosen','legacySolo')),
                            clockSolo=int(yes('retry','legacySolo')),cueTick=r[0]['cues']['changed']))
        if condition in ('faster','slower') and moved:
            if x and not y:save('changedWin')
            if y and not x:save('changedLoss')
            if all(took(p['arms']['chosen']['pair']['A'])!=None for p in r+orig):save('cueTiming')
        if condition=='late' and moved and before and not x and y:save('delayedLoss')
        if condition=='blind' and moved and y:save('blind')
for name,rows in [('differences',differences),('changed',changed)]:
    with (C/(name+'.csv')).open('w') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
(C/'witnesses.json').write_text(json.dumps(witnesses,indent=2)+'\n')
print(dict(primary))
print({k:(v['key'],v['condition']) for k,v in witnesses.items()})
print(decisions)
