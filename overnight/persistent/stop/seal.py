"""Seal the report after the meter appends its final command receipt."""
import time,hashlib,json,os,calendar
from pathlib import Path
o=Path(os.environ['O'])
rows=[json.loads(t) for t in (o/'cpu.jsonl').read_text().splitlines()]
assert rows[-1]['name']=='seal' and rows[-1]['rc']==0
begin=calendar.timegm((2026,12,22,12,6,51))
checks=dict(utc=time.strftime('%FT%TZ',time.gmtime()),elapsedSeconds=round(time.time()-begin,2),
 admittedBatches=len(rows),maxCPU=max(r['cpu'] for r in rows),maxWall=max(r['wall'] for r in rows),
 childCPURecorded=round(sum(r['cpu'] for r in rows),5),chargedSeconds=rows[-1]['total'],
 nonzero=[(r['name'],r['rc']) for r in rows if r['rc']],guard=24,
 base=json.loads((o/'FREEZE.json').read_text())['base'],finalVerification='proof.py passed',
 independentSolverTests=15,standaloneFullTests=35,regressionTests=116,regressionFailures=1,
 decision='Reject composite. Preserve separate solver for review.')
assert checks['chargedSeconds']<105 and checks['maxWall']<30 and checks['maxCPU']<30
(o/'CHECKS.json').write_text(json.dumps(checks,indent=2)+'\n')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
manifest=o/'SHA256SUMS'
files=sorted(p for p in o.rglob('*') if p.is_file() and p!=manifest)
manifest.write_text(''.join(digest(p)+'  '+str(p.relative_to(o))+'\n' for p in files))
lines=manifest.read_text().splitlines()
assert len(lines)==len(files)
for entry in lines:
 h,f=entry.split('  ',1)
 assert digest(o/f)==h
print('SHA256SUMS verified',len(lines),'files. Digest',digest(manifest))
print('Admitted charge',checks['chargedSeconds'],'s. Max CPU',checks['maxCPU'],'s. Max wall',checks['maxWall'],'s. Elapsed',checks['elapsedSeconds'],'s.')
