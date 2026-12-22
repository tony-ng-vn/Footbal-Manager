"""Sign off the exchange without generating any new example or modifying an input."""
import csv
import datetime
import hashlib
import json
import re
import subprocess
from pathlib import Path

A=Path(__file__).resolve().parent
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
get=lambda name:json.loads((A/name).read_text())
git=lambda *a:subprocess.check_output(['git',*a],text=True).strip()
frozen=get('lock.json')
assert h(A/'lock.json')==(A/'lock.digest').read_text().strip()
for name,signature in frozen['files'].items(): assert h(name)==signature,name
assert git('rev-parse','HEAD')==frozen['base']
assert not git('status','--porcelain','--','src','tests')
assert git('rev-parse','origin/coordination')=='38e33b92d94c68ce96c3c90715a6892daf056bcf'
assert not Path((A/'extract.path').read_text().strip()).exists()
assert [x['round'] for x in get('feedback.json')]==list(range(12))
assert get('development-feedback.json')==get('feedback.json')[:10]
assert get('offline.json')==get('final-offline.json')
for name in ['HANDOFF.md','PANEL-RESULTS.md','RESERVE.md','MECHANICS.md']:
    doc=(A/name).read_text()
    assert doc.isascii() and not any(re.findall(r'[\u2013\u2014]',doc))
    for link in re.findall(r'\]\(([^)]+)\)',doc):
        assert (A/link).exists(),(name,link)
report=get('panel.json')
g=report['overall']
x=get('exposure.json')
records=list(csv.DictReader((A/'contexts.csv').open()))
assert len(records)==48 and len(set(row['seed'] for row in records))==12
assert report['index']==dict(missing=[],extra=[],failed=False)
assert report['opened']==12 and report['excluded']==88 and len(report['hashes'])==4
assert not report['effects']
assert g['causes']=={'landing':3,'line':45}
assert g['changedScore']==1 and g['changedOrder']==48
assert g['commonStrikes']['total']==g['commonStrikes']['retained']==48
assert g['matched']['bothAssisted']==0 and g['matched']['medianDelay'] is None
assert all(r['screen']['conclusion']=='fails' for r in report['byPlan'].values())
assert all(q['stock']['all']['wrongStock'] and q['joint']['all']['wrongStock'] for q in report['bySeed'].values())
for s in ['stock','joint']:
    r=g[s]
    a=r['all']
    c=x[s]['counts']
    assert a['wrongStock']==c['switch']==c['tied']==a['falseCheckStock']
    assert a['wrongJoint']==a['missedJoint']==a['falseCheckJoint']==0
    assert r['observed']==a['command']-a['unobservedEnd']
    assert r['negative']['wrongJoint']==r['negative']['switched']==0
    assert x[s]['ownCount']==0 and c['sameTickChanged']==0
    assert r['uniqueLaterTouches']==c['ownLaterDistinct']
    assert sum(int(z[s+'_incorrectOld']) for z in records)==a['wrongStock']
    assert sum(int(z[s+'_command']) for z in records)==a['command']
    assert sum(int(z[s+'_touches']) for z in records)==r['eventCounts']['touch']+r['eventCounts']['strike']
    for key in ['teammate','opponent','whistle','cutoff']:
        assert sum(int(z[s+'_'+key]) for z in records)==r['nextDifferent'][key]
assert x['stock']['goals'][0]['key']=='advanced/9841009/-1' and not x['joint']['goals']
ledger=[json.loads(line) for line in (A/'cpu.jsonl').read_text().splitlines()]
assert all(t['cpu']<=33 and t['wall']<=34 for t in ledger)
assert ledger[-1]['total']<140
assert [t['label'] for t in ledger if t['status']] == ['red','adjacent']
out=dict(seal=h(A/'lock.json'),primaryHash=report['hash'],base=frozen['base'],joint=frozen['patch'],
         fullPatch=h(A/'full.patch'),standalone=h(A/'validation.patch'),increment=h(A/'after-Joint.patch'),
         checkedFrozenFiles=len(frozen['files']),opened=report['opened'],protected=report['excluded'],
         primaryPairs=48,repeatPairs=4,missing=0,observedClaims=get('fractions.json')['counts'],
         finalCheckUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
         cpuBeforeReceipt=ledger[-1]['total'],largestPreviousCpu=max(t['cpu'] for t in ledger),
         largestPreviousActiveWall=max(t['wall'] for t in ledger),offlineReproduced=True,
         earlierAdverseCasesIncluded=True,decision='isolated mechanical revision only',movement='both plans failed')
with (A/'receipt.json').open('x') as dest:print(json.dumps(out,indent=2),file=dest)
files=sorted(p for p in A.rglob('*') if p.is_file() and p.name not in {'cpu.jsonl','manifest.sha256','finalize.log'})
with (A/'manifest.sha256').open('x') as dest:
    for file in files:print(h(file)+'  '+str(file.relative_to(A)),file=dest)
print('Checked',len(frozen['files']),'locked files, all handoff links, cross-totals and the complete 48-row accounting.')
print('Indexed',len(files),'saved files. Resource and finalization logs remain outside the static index.')
