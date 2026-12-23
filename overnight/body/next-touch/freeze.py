from pathlib import Path
import sys,json,datetime,hashlib,statistics
from dataclasses import asdict
s=Path('research/phase1/body/next_touch')
sys.path.insert(0,str(s))
from experiment import fixtures
root=Path(__file__).parent
def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def inputs(group):
    return [asdict(c) for c in fixtures(group)]
records={}
scores={}
for n in range(1,5):
    files=[root/f'r{n}-{g}.json' for g in ('dev','quiet')]
    dev,quiet=[json.loads(p.read_text()) for p in files]
    for report in (dev,quiet):
        assert [r['case'] for r in report['rows']]==[asdict(c)|{'target':c.target} for c in fixtures(report['group'])]
        digests=[r['passive']['digest'] for r in report['rows']]
        assert records.setdefault(report['group'],digests)==digests
    arms=['primary','contrary']
    scores[dev['response']]=[sum(dev['paired'][a]['passive']['falls_added_saved'][0] for a in arms),-sum(dev['summary'][a]['supported'] for a in arms),-len(dev['both_supported']),-sum(dev['summary'][a]['powered'] for a in arms),round(statistics.median(r[a]['slip_mm'] for r in dev['rows'] for a in arms),6)]
selected=min(scores,key=scores.get)
assert selected=='steer'
files=[*(s/f for f in ['experiment.py','trial.py','response.py']),*(s.parent/f for f in ('receiving.py','responses.py')),Path('research/body/player.xml'),Path('research/body/body.py'),Path('research/body/recovery.py'),Path('research/human-motion/receiving-pilot/pilot.py'),Path('research/human-motion/trailing-pilot/pilot.py')]
reg=json.loads((root/'feedback.json').read_text())
assert [row['round'] for row in reg if isinstance(row['round'],int)]==[0,1,2,3,4]
design={group:inputs(group) for group in ['dev','validation','final','mirrors']}
assert len({r['seed'] for group in ['dev','validation','final'] for r in design[group]})==48
assert len(set(tuple(v for k,v in r.items() if k!='seed') for r in design['final']))==32
frozen=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),base='fa0d8af952a83b95c6d4e3617247448be6d6aa90',role='body',coordination='38e33b92d94c68ce96c3c90715a6892daf056bcf',protocol=checksum(root/'PROTOCOL.md'),source={str(p):checksum(p) for p in files},development={p.name:checksum(p) for p in root.glob('r?-*.json')},selection='Eight pressure development starts, both lane requests. Count added falls then negative supported, negative supported both ways, negative powered, median full slip. Quiet separate.',scores=scores,selected=selected,inputs=design,rule='Both active directions must pass the no-new-falls and paired-slip gates. Report lane occupancy at 500 ms and powered supported returns separately. Require commanded and passive lane gains on the same time horizon. Paired primary and contrary requests, cancellation 50 ms into the command, original Recovery and no-command EarlyBrace on every held-out pressure start. No refit. Four separate final mirrors, historical cases and reversal probes excluded from acceptance.')
with (root/'frozen.json').open('x') as f:print(json.dumps(frozen,indent=2),file=f)
print(frozen['utc'],scores,selected)
