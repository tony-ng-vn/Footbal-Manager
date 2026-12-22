from pathlib import Path
from datetime import datetime, timezone
import json,sys
c=Path(__file__).resolve().parent
log=(c/'compute.jsonl').read_bytes()
rows=[json.loads(r) for r in log.splitlines()]
now=datetime.now(timezone.utc)
elapsed=round((now-datetime.fromisoformat('2026-12-22T11:53:20+00:00')).total_seconds(),1)
errors=[(r['utc'],r['exit'],r['cmd'][-1]) for r in rows if r['exit']]
charge=round(sum(r['charge'] for r in rows),6)
summary=dict(utc=now.isoformat(),wallSeconds=elapsed,admissions=len(rows),nonzero=errors,
             childCPU=round(sum(r['cpu'] for r in rows),6),charge=charge,
             largestCPU=max(r['cpu'] for r in rows),largestWall=max(r['wall'] for r in rows),
             inclAllowance=round(charge+.10*len(rows),3))
print(json.dumps(summary))
assert elapsed<4500 and charge<121 and summary['largestWall']<=34 and summary['largestCPU']<40
if '--snapshot' in sys.argv:
    (c/'compute-through-proof.jsonl').write_bytes(log)
    (c/'account.json').write_text(json.dumps(summary,indent=2)+'\n')
