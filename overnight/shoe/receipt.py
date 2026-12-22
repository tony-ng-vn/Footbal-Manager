"""Check and compress the sealed results. Use --check to compare the saved receipt."""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import csv,json,sys
S=Path(__file__).resolve().parent
def read(name):
    return json.loads((S/name).read_text())
def digest(name):
    return sha256((S/name).read_bytes()).hexdigest()
for name,h in read('reserve-seal.json')['inputs'].items():
    assert h==digest(name),name
assert digest('freeze.json')=='ac753db2b9eff6bef73e1767e78cd28c9f86954a640649ef7bf2c5aab3b88d4b'
assert digest('final/fresh.json.gz')=='8a0adc234570dd2e6dad3f37def415a19ca01c6255213db0c1130f1ab8e4f2c7'
assert digest('final/witness.json')==digest('witness.json')
assert digest('final/reflections.json')==digest('reflections.json')
assert digest('final/bake.json.gz')==digest('bake.json.gz')
assert digest('final/equivalence.json')==digest('equivalence.json')
assert read('final/equivalence.json')['cases']==332
assert len(read('limits.json'))==5
assert len(read('markers.json')['records'])==43
assert len(read('final/witness.json')['rows'])==28
assert [r['round'] for r in read('feedback.json')]==list(range(38))
assert read('feedback.json')[:36]==read('checks/feedback-through-35.json')
bench=read('final/benchmark.json')
totals=read('totals.json')
fields='n decided excluded hit clear paired old new oldWithin2 newWithin2 gains losses gainDraws regions air insideKeys insideMissed negativeVerticalExitOnGround postBodyPredictions'.split()
def summarize(label):
    t=totals[label]
    out={k:t[k] for k in fields}
    out['matchedErrors']={k:dict(oldMedian=m['old']['median'],newMedian=m['new']['median'],
        oldP90=m['old']['p90'],newP90=m['new']['p90'],newMax=m['new']['max'],
        better=m['better'],worse=m['worse']) for k,m in t['metrics'].items()}
    out['largestAbsoluteGapMm']=max(abs(t['allPredictionMm'][k]) for k in ['min','max'])
    assert not t['losses']
    expected={k:t[v] for k,v in [('same','hit'),('clear','clear')] if t[v]}
    assert t['new']==expected
    if label!='middle':
        assert t['newWithin2']==t['hit'] and out['largestAbsoluteGapMm']<2
        for k in ('timeMs','absMm','normalDeg','closingMps','exitDeg'):
            assert t['metrics'][k]['worse']==0,(label,k)
    print(label,t['n'],t['decided'],t['hit'],t['clear'],t['oldWithin2'],t['newWithin2'],len(t['gains']),len(t['losses']))
    return out
cohorts={k:summarize(k) for k in ('historical','credit','fresh','transfer','held-primary','middle','reserve','material')}
assert totals['historical']['gainDraws']==2 and totals['reserve']['gainDraws']==8
assert totals['held-primary']['excluded']=={'earlier non-boot surface':28,'limb envelope':7,'root conflict':2,'surface or material velocity tolerance':1}
assert totals['held-primary']['postBodyPredictions']==15
assert totals['missLedger']['actorRows']==108
rows=list(csv.DictReader((S/'events.csv').open()))
for label in ['validation','broad','fresh','transfer','middle','reserve','material']:
    data=[r for r in rows if r['cohort']==label]
    assert len(data)==totals[label]['n']
    accepted=[r for r in data if r['newStatus']!='censored']
    assert len(accepted)==totals[label]['decided']
    for k,prefix in [('old','old'),('new','new')]:
        assert Counter(r[prefix+'Status'] for r in accepted)==totals[label][k]
        assert sum(bool(r[prefix+'Mm']) and abs(float(r[prefix+'Mm']))<=2 for r in accepted)==totals[label][k+'Within2']
    for r in accepted:
        if r['reference']=='hit':
            assert r['verified']=='True' and r['referenceName']==r['newName']
            assert min(float(r[x]) for x in ('sweptClosing','incidentClosing','newSweep','newClosing'))>0
rechecks=[read(g+'-recheck.json')['summary'] for g in ('validation','broad')]
assert all(x['repeated']==x['unaccelerated']==x['n']==128 and not x['failures'] for x in rechecks)
assert sum(x['nonNested'] for x in rechecks)+totals['historical']['refinedCount']==256
live=read('final/live.json')
assert [r['summary']['first'] for r in live['results']]==['away-8/Left','home-8/Right']
files=['shoe.patch','shoe-increment.patch','freeze.json','reserve-seal.json','final/benchmark.json','totals.json','feedback.json','events.csv','misses.csv','exceptions.csv','mechanisms.csv']
files+=['motion-recheck.json','clear-recheck.json']
misses=read(files[-1])['summary']
movements=read(files[-2])['summary']
assert misses['available']==misses['checked']==58 and not misses['guard'] and not misses['failures']
assert movements['unaccelerated']==movements['n']==100 and not movements['failures']
assert not movements['near']['overTwo'] and len(movements['middle']['overTwo'])==3
assert misses['checked']+totals['transfer']['clear']==totals['held-primary']['clear']
receipt={'decision':'Retain for near first-contact comparison only. Require body and pitch ordering before any integration.',
    'scope':'Incoming pass on committed motion only. Nested and matched cohorts must not be summed.',
    'hashes':{file:digest(file) for file in files},
    'live':[r['summary'] for r in live['results']],
    'cohorts':cohorts,'historicalAdditionalChecks':rechecks,
    'movementRecheck':movements,'clearDuelRecheck':misses,
    'missLedger':totals['missLedger'],'freshPairs':totals['freshPairs'],
    'msPerSimulatedPlayerSecond':{n:{k:row[k]['msPerPlayerSecond'] for k in ('old','eighth','boxed')} for n,row in bench['tables'].items()},
    'packedBytes':bench['bake']['packedBytes'],'offlineReaderCpuMs':bench['offline']['cpuMs'],'offlineInputs':len(bench['offline']['inputs'])}
previous=read('checks/RESULT-through-35.json')
for key,value in previous.items():
    if key!='hashes': assert receipt[key]==value,key
payload=(json.dumps(receipt,indent=2,allow_nan=False)+'\n').encode()
if '--check' in sys.argv:
    assert (S/'RESULT.json').read_bytes()==payload
else:
    with (S/'RESULT.json').open('xb') as f:f.write(payload)
print('Verified',len(rows),'cohort rows and',len(receipt['hashes']),'evidence hashes.')
