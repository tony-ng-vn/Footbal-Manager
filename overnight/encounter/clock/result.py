"""Compact result derived from the frozen report and independent receipts."""
from pathlib import Path
import hashlib,json
C=Path(__file__).resolve().parent
def js(name):return json.loads((C/name).read_text())
def digest(p):return hashlib.sha256((C/p).read_bytes()).hexdigest()
d=js('report/totals.json')
p=d['primary']
primary=p['paired']['retry']
x=d['responsePairs']
m=js('multiplicity.json')
def small(item):
    return {k:item[k] for k in ['n','chosen','control','gains','losses','both','neither','netPP','signP']}
arms={arm:small(q['pressure']) for arm,q in p['paired'].items()}
core={k:small(primary[k]) for k in ['legacyFirst','legacyUseful','legacySolo','legacyLong','complete',
    'complete_threat','common_intent','common_activeThreat','compatible','clean','useful','clear','projection']}
response={k:dict(pressure=small(v['paired']['retry']['pressure']),moved=v.get('change',{}).get('chosenMovedBoth'))
          for k,v in x.items()}
motors=json.loads(next(s for s in (C/'admissions.txt').read_text().splitlines() if s.startswith('{')))
assert primary['pressure']['n']==96 and [primary['pressure'][k] for k in ['chosen','control','gains','losses','both','neither']]==[10,8,2,0,8,86]
assert primary['common_activeThreat']['n']==35 and primary['common_activeThreat']['chosen']==primary['common_activeThreat']['control']==4
assert d['decision']['result']=='hold' and all(row['clear']['chosen']==row['clear']['control']==0 for row in p['paired'].values())
assert m['cleanHit']['occurrences']==100 and motors['asks']==2038
assert 'All original files match' in (C/'proof.txt').read_text()
result=dict(schema='encounter-clock/1',base=js('freeze.json')['base'],seal=digest('freeze.json'),
    decision=d['decision'],unit='one physical start requiring both mirrors',
    qualification='All marker pressure counts are conditional. Every arm has zero dual-screen pressure clearances.',
    archived=dict(n=64,chosen=13,fixed=9,retry=13,once5=8,retry5=8,jitter=7,recovered=4),
    primaryMarker=arms,ordinary=small(d['ordinary']['paired']['retry']['pressure']),
    wide=small(d['wide']['paired']['retry']['pressure']),privateVsHeld=core,
    identicalHistories=primary['pressure']['sameMotion'],primaryCensoredEither=primary['pressure']['eitherStopped'],
    independentResponse=response,aggregate=d['summary'],motors=motors,
    attemptsByHistory=m,verification=dict(tests=83,archivedHashes=256,repeatedTrials=856,
         independentPairedTables=336,fullSkinChecks=24,lateTies=4),
    next='Verify first surface and residual entry ordering plus support and braking before reconsidering timing.',
    hashes={p:digest(p) for p in ['clock.patch','clock-increment.patch','report/contrasts.csv','report/pairs.csv',
        'report/totals.json','report/cutoffs.csv.gz','report/starts.csv','feedback.json','examples.jsonl.gz']})
(C/'RESULT.json').write_text(json.dumps(result,indent=2)+'\n')
print('Decision',result['decision']['result'],'Archived',result['archived'],'Primary',arms['retry'])
