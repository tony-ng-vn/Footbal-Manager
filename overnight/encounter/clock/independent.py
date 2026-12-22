"""Separate reconstruction of the paired cells, cuts and replay hashes from saved bytes."""
import json,gzip,hashlib,csv,math
from pathlib import Path
from collections import Counter
c=Path(__file__).resolve().parent
seal=json.loads((c/'freeze.json').read_text())
summary=json.loads((c/'report/totals.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
totals={}
starts=set()
allkeys=set()
count=Counter()
details=[]
def take(p):
    e=p['A']
    return e.get('tick') if e['status']=='launch' else None
def check_trial(p):
    marks=p['marker']
    events=marks['events']
    shoe=p['shoe']
    old=shoe.get('old')
    t=p['cut']['time'] if p['cut'] else math.inf
    assert p['clean']==math.isinf(t)
    assert marks['clean']==(not marks['stop'] and not marks['invalid'])
    for e in events:
        assert abs(e['time']-(e['k']+e['fraction'])/120)<1e-12
        assert e['credit']==bool(marks['clean'] and e['active'] and e['through'] and not e['failures'])
    expected=[]
    for cutoff in [marks['stop'],marks['risk'],marks['chord'],marks['sub'],marks['invalid'],p['tail']]:
        if cutoff:expected.append(cutoff['time'])
    if shoe['state'] in ('clear','within 2 mm'):
        assert not shoe['cut']
        if old:
            assert abs(shoe['mm'])<=2 and old['name']==shoe['first']['name']
        else:
            assert shoe['first']['kind']=='clear'
    else:
        candidates=[]
        if old:candidates.append(old['step']/120)
        if 'lo' in shoe['first']:candidates.append(shoe['first']['lo']/120)
        assert abs(min(candidates)-shoe['cut']['time'])<1e-12
        expected.append(min(candidates))
    if expected:
        assert abs(min(expected)-t)<1e-12
    else:
        assert p['clean']
    if p['clean'] and events:
        assert len(events)==1 and 0<shoe['mm']<=2
    assert p['achieved']==(events[0]['who'] if events and events[0]['time']<t else None)
    for who in ('A','B'):
        if who not in p:continue
        v=p[who]
        log=v.get('log',[])
        for j,(tick,choice,reason,seen) in enumerate(log):
            assert j==tick and tick<=13 and tick/20<t
            if seen:assert seen[2]>=0
        if v.get('tick') is not None:assert v['tick']/20<t
    count['events']+=len(events)
    count['trials']+=1
    count['clean']+=p['clean']
    count['afterCut']+=sum(h['time']>=t for h in events)
    count['bodyCuts']+=bool(marks['stop'])
    count['surfaceCuts']+=bool(shoe['cut'])
    count['lateCuts']+=bool(p['tail'])
def score(w,b):
    p=w['pair']
    contact=p['marker']['events']
    opp=b['marker']['events']
    r=b['B']['frozen']
    live=p['B']['frozen']
    can=bool(opp and b['marker']['clean'] and r['launch']==live['launch'] and
             (not r['launch'] or r['tick']==live['tick']))
    action=bool(contact and contact[0]['who']=='A' and contact[0]['credit'])
    pressure=bool(can and action and all(e['who']=='A' for e in contact) and p['marker']['postMm']>0)
    compatible=bool(pressure and not p['shoe']['cut'] and not b['shoe']['cut'])
    clear=bool(pressure and p['clean'] and b['clean'])
    f={'pressure':pressure,'clear':clear,'compatible':compatible,'threat':can,
       'legacyUseful':action,'legacyLong':bool(pressure and contact[0]['sustained']),
       'activeThreat':bool(can and opp[0]['credit']),'legacyFirst':bool(contact and p['marker']['clean'] and contact[0]['who']=='A')}
    for k,v in f.items():assert w['metrics'][k]==v,(k,v,w['metrics'][k])
    return f
def read(file):
    stream=gzip.decompress(file.read_bytes()).splitlines()
    return [json.loads(s) for s in stream],sha(b'['+b','.join(stream)+b']')
for group,s in seal['schedule'].items():
    for part in range(s['batches']):
        name=f'{group}-{part}'
        rows,digest=read(c/'fresh'/(name+'.jsonl.gz'))
        logs=[j for f in c.glob('fresh-'+name+'*.txt') for j in f.read_text().splitlines() if j.startswith('{"name":')]
        assert len(logs)==1 and json.loads(logs[0])['rawHash']==digest
        assert len(rows)==s['batch']*2
        for right,left in zip(rows[::2],rows[1::2]):
            key=right['key']
            assert key==left['key'] and key not in allkeys
            allkeys.add(key)
            start=right['spec']
            physical=json.dumps([start['start'],start['a'],start['b']],sort_keys=True)
            assert physical not in starts
            starts.add(physical)
            for name,case in right['cases'].items():
                cases=[v['cases'][name] for v in [right,left]]
                for x in cases:check_trial(x['rival'])
                paired={}
                for label in case['arms']:
                    seq=[]
                    for j,x in enumerate(cases):
                        w=x['arms'][label]
                        check_trial(w['pair'])
                        check_trial(w['solo'])
                        seq.append(score(w,x['rival']))
                        a=w['pair']['A']
                        if label in ('retry','retry5'):
                            begin=4 if label=='retry' else 5
                            queries=[d for d in a['log'] if d[0]>=begin]
                            assert len(queries)==a['probes']
                            assert all(v[2]=='gate shut' for v in queries[:-1])
                            assert a['closed']==sum(v[2]=='gate shut' for v in queries)
                            assert a['status']!='refused'
                            if a['status']=='launch':
                                assert queries[-1][1:3]==['go','gate open']
                            count['probes']+=a['probes']
                        if label in ('retry','fixed') and name in ('late','blind'):
                            base=[right,left][j]['cases']['original']['arms'][label]
                            for mode in ('pair','solo'):
                                assert base[mode]['hash']==w[mode]['hash']
                                count['matchedBlindLate']+=1
                        if label=='chosen' and name=='blind':
                            assert a['status']!='launch' and a['first'] is None
                    paired[label]={k:all(v[k] for v in seq) for k in seq[0]}
                for label,f in paired.items():
                    if label=='chosen':continue
                    for field,value in f.items():
                        tags=[group] if name=='original' else []
                        if not s['challenge']:tags.append('primary')
                        else:tags.append('responsePairs/'+name)
                        for tag in tags:
                            totals.setdefault((tag,label,field),Counter())[(paired['chosen'][field],value)]+=1
for (tag,label,field),v in totals.items():
    ptr=summary
    for x in tag.split('/'):ptr=ptr[x]
    m=ptr['paired'][label][field]
    assert [m[k] for k in ['both','gains','losses','neither']]==[v[i] for i in [(True,True),(True,False),(False,True),(False,False)]]
assert len(starts)==len(allkeys)==120 and count['trials']==5136
assert count['events']==summary['summary']['events'] and count['clean']==summary['summary']['clean']
assert count['afterCut']==count['events']-summary['summary']['beforeCut']
assert len(list(csv.DictReader(gzip.open(c/'report/cutoffs.csv.gz','rt'))))==count['trials']
print('Independent verification passed',len(totals),'paired tables and',len(starts),'starts across 12 hashed batches.')
print(json.dumps(count))
