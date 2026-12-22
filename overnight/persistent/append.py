"""Append one measured trial before choosing the next one."""
from pathlib import Path
import time, json, sys
p=Path(__file__).with_name('feedback.json')
log=json.loads(p.read_text())
row=json.loads(sys.stdin.read())
assert set(row)==set('round hypothesis change command inputs outcome feedback decision next'.split())
assert row['round'] not in [x['round'] for x in log]
row['utc']=time.strftime('%FT%TZ',time.gmtime())
log.append(row)
p.write_text(json.dumps(log,indent=2)+'\n')
