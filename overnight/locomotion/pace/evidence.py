from pathlib import Path
from datetime import datetime,timezone
from collections import Counter
import hashlib,json,subprocess
out=Path(__file__).resolve().parent
def read(name):return json.loads((out/name).read_text())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
initial=read('inventory.json')
prior=initial['prior']
assert all(digest(Path(path))==sha for path,sha in prior.items() if path!='src/small-match/movement.ts')
patch=read('patch-check.json')
assert all(digest(Path(p))==sha for p,sha in patch['files'].items())
assert digest(out/'pace.patch')==patch['sha256']
assert digest(out/'freeze.json')=='a2044def0c9f7564a7b2d22d9f2fdf90cce80566e2b64523495c957560622d10'
assert read('fresh.json')==read('pinned-fresh.json')
assert (out/'fresh.json').read_bytes()==(out/'pinned-fresh.json').read_bytes()
assert digest(out/'pinned-sample/9852600.json')==digest(out/'validation/normal/9852600.json')
saved=Path('artifacts/phase1/pace')
assert digest(saved/'pinned-sample/9852600.json')==digest(saved/'validation-normal/9852600.json')
for name in ['targeted.log','pinned-tests.log']:
    text=(out/name).read_text()
    assert 'pass 30' in text and 'fail 0' in text
counts={}
for stage,file,stress in [('development','r8.json','stress8.json'),('fresh','fresh.json','fresh-stress.json')]:
    base=read(file)
    extra=read(stress)
    pairs=[(r,r['trial']) for r in base['touches']]+list(zip(extra['reference'],extra['results'][0]['trial']))
    assert len(pairs)==240
    def what(row):
        return 'receiver' if row['received'] else 'defender' if row['first'] else 'none'
    assert all(all(a[k]==b[k] for k in ['side','drift','pressed','cue','offset']) for a,b in pairs)
    before=Counter(what(a) for a,b in pairs)
    after=Counter(what(b) for a,b in pairs)
    pairsOut=Counter(what(a)+' to '+what(b) for a,b in pairs)
    counts[stage]=dict(before=before,after=after,paired=pairsOut)
print(counts)
r=read('failed-contact.json')['adverse'][0]
print('First change',r['after']['firstBrake'],'common step',r['after']['common']['step'],'stock vx',r['before']['common']['vx'],'trial vx',r['after']['common']['vx'])
print('closest at',r['after']['closest']['time'],'first negative',r['after']['touch']['time'])
print('tape',read('changed-entries.json')[0])
log=[json.loads(line) for line in (out/'cpu.jsonl').read_text().splitlines()]
print('runs',len(log),'cpu',round(sum(r['cpu'] for r in log),4),'charge',round(sum(r['charge'] for r in log),4),'max',max((r['cpu'],r['label']) for r in log),max(r['wall'] for r in log),max(r['rss'] for r in log))
print('exits',[(r['label'],r['exit']) for r in log if r['exit']])
assert all(x['wall']<45 for x in log)
assert set(read('freeze.json')['validation']).isdisjoint(read('freeze.json')['confirmation'])
assert sum(x['charge'] for x in log)<137
assert len(read('recount.json')['counts'])==88
receipt=dict(utc=datetime.now(timezone.utc).isoformat(),rolls=counts,restoredReplay='9852600 normal, byte equal including 1 Hz and live decisions',
             courses='fresh 10 and first 144 receptions byte equal',testsPerTree=30,priorFilesVerified=17,
             rawTrajectories={str(p):digest(p) for name in ['final-dev','validation-normal','validation-reverse','confirmation-normal','confirmation-reverse'] for p in (saved/name).glob('*.json')})
with (out/'verification.json').open('x') as f:json.dump(receipt,f,indent=2)
