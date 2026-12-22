import csv,gzip,json
from pathlib import Path
from collections import Counter
c=Path(__file__).resolve().parent
rows={}
for file in sorted((c/'fresh').glob('*.jsonl.gz')):
    for line in gzip.open(file):
        row=json.loads(line)
        rows[(row['key'],row['side'])]=row
def status(p):
    return p['status']+'@'+str(p.get('tick'))
def summary(p):
    m=p['marker']
    return dict(time=[round(e['time'],9) for e in m['events']],seq=m['seq'],
                credited=[w for w in ('A','B') if p.get(w,{}).get('frozen',{}).get('credit')],
                failures=[e['failures'] for e in m['events']],skate=[e.get('contactMm') for e in m['events']],
                who=p['shoe']['first'].get('name'),entry=p['shoe']['first'].get('step'),mm=p['shoe']['mm'],
                cut=p['cut'],residual=m['chord'],before=p['eventsBefore'])
keys=[9884007,9884212,9884231,9884001,9884206,9884046,9884209,9884400,9884402]
strict=[]
disagree=[]
one=[]
for (k,side),row in rows.items():
    if side!='Right' or k>=9884400:continue
    v=row['cases']['original']['arms']
    left=rows[k,'Left']['cases']['original']['arms']
    if all(q['retry']['metrics']['useful'] for q in [v,left]):strict.append(k)
    for a in v:
        if v[a]['metrics']['pressure']!=left[a]['metrics']['pressure']:
            disagree.append((k,a,v[a]['metrics']['pressure'],left[a]['metrics']['pressure']))
        if v[a]['pair']['A'].get('tick')!=left[a]['pair']['A'].get('tick'):
            one.append((k,a,status(v[a]['pair']['A']),status(left[a]['pair']['A'])))
print('Strict retry A useful',strict,'differing sides',disagree,'timing',one)
keys.extend(strict)
keys.extend(e[0] for e in disagree)
out={}
for k in dict.fromkeys(keys):
    row=rows[k,'Right']
    out[k]={}
    for name in ['original','late','faster','slower']:
        if name not in row['cases']: continue
        a=row['cases'][name]
        print(k,name,'B alone',status(a['rival']['B']),a['rival']['B']['frozen']['credit'],a['rival']['clean'])
        cases=out[k][name]={'B':summary(a['rival'])}
        for arm in ['chosen','retry']:
            w=a['arms'][arm]
            p=w['pair']
            q=summary(p)
            events=p['marker']['events']
            d=dict(status=status(p['A']),bStatus=status(p['B']),sight=p['A']['first'],log=p['A']['log'],
                   originalPressure=w['metrics']['pressure'],threat=w['metrics']['activeThreat'],
                   cleanA=w['metrics']['useful'],solo=summary(w['solo']),duel=q)
            cases[arm]=d
            print(arm,d['status'],d['bStatus'],d['sight'],q['seq'],q['time'],q['failures'],
                  'gap',round(q['mm'],4) if q['mm'] is not None else None,
                  'cut',q['cut'], 'solo',d['solo']['time'],d['solo']['credited'])
(c/'details.json').write_text(json.dumps(out,indent=2)+'\n')
print('Exposure safety')
for label in ['chosen','fixed','retry','once5','retry5','jitter']:
    seq=[r['cases']['original']['arms'][label]['pair'] for (k,side),r in rows.items() if k<9884400]
    print(label,'probes',sum(p['A']['probes'] for p in seq),'closed',sum(p['A']['closed'] for p in seq),
          'no contact',sum(p['clean'] and not p['eventsBefore'] for p in seq),
          'B credited',sum(p['marker']['clean'] and p['B']['frozen']['credit'] for p in seq),
          'gaps',Counter(p['shoe']['state'] for p in seq),
          'stops',Counter(p['cut']['reason'] for p in seq if p['cut']))
print('Condition changes')
for condition in ['original','blind','late','otherPlant','shiftedA','faster','slower']:
    for label in ['chosen','retry']:
        values=[r['cases'][condition]['arms'][label]['pair'] for (k,side),r in rows.items() if k>=9884400]
        print(condition,label,Counter(p['A'].get('reason') for p in values),
              'at 4',Counter(tuple(p['A']['atFour']['plants']) for p in values),
              'B',Counter(tuple(p['B']['atFour']['plants']) for p in values))
print('Speed-conditioned change counts')
for condition in ['faster','slower','late','blind']:
    group=[p for p in csv.DictReader((c/'changed.csv').open()) if p['condition']==condition]
    print(condition,Counter((p['moved'],p['chosen'],p['clock']) for p in group))
