"""Check the completed CLI match against both repeats without running another game.
The original run counted all contacts together. The research sampler splits each category by side."""
from pathlib import Path
from collections import Counter
import json,gzip,hashlib,sys
r=Path(__file__).resolve().parent
read=lambda q:json.loads(q.read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
q=r/'joint-official.log'
a=read(q)
src=read(r/'joint-freeze.json')
assert sha((r.parent/'Joint.patch').read_bytes())==src['patch']
assert sha((r/'joint-replay.py').read_bytes())==read(r/'joint-baseline.json')['runner']==read(r/'joint-source.json')['runner']
assert a['actors']==22 and a['keepers']==['home-1','away-1'] and a['seconds']==5400
for root in [r/'full/joint/83167',r/'full/joint/83167-repeat']:
 ref=read(root/'summary.json');more=read(root/'extra.json')
 b=gzip.decompress((root/'events.json.gz').read_bytes())
 events=json.loads(b)
 assert len(events)==a['events'] and sha(b)==a['eventHash']
 assert more['samples']==108001 and more['frameHits']==a['frameHits']
 for k in ['seed','score','tick','events','finalHash','coachHash','eventHash']:
  assert a[k]==ref[k]
 assert a['counts']==Counter((e['action'] if e['kind']=='strike' else e.get('restart') or e['kind']) for e in events)
 assert a['counts']=={k.removeprefix('restart-'):sum(x) for k,x in ref['counts'].items()}
 assert a['changes']==[sum(c['team']==t for c in read(root/'changes.json')) for t in (0,1)]
 assert sha((root/'changes.json').read_bytes())==a['coachHash']
report=dict(stage='official',patch=src['patch'],result=a,output=sha(q.read_bytes()),verify=sha(Path(__file__).read_bytes()),runner=sha((r/'joint-replay.py').read_bytes()),cmd=['node','tools/play-match.ts','--seed','83167'],normalized='CLI counts both teams together. Sampler counts each team separately and labels restarts with restart-. Initial report comparator failed on structure. Rechecked completed output against raw events and two complete runs.',verified=True)
dest=r/'joint-official.json'
if '--save' in sys.argv:
 with dest.open('x') as fp:json.dump(report,fp,indent=1)
else:assert read(dest)==report
print(a['score'],a['events'],'matching CLI and both repetitions, exact events, final, coach and counts')
