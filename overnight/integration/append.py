import json,sys,datetime
from pathlib import Path
out=Path(__file__).parent/'feedback.json'
old=json.loads(out.read_text())
new=json.load(sys.stdin)
assert 'round' in new and not any(r['round']==new['round'] for r in old)
new['at']=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
out.write_text(json.dumps(old+[new],indent=2)+'\n')
