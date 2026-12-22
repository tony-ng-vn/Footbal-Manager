import json,sys,datetime
from pathlib import Path
p=Path(__file__).with_name('feedback.json')
data=json.loads(p.read_text())
item=json.load(sys.stdin)
assert len(data)==item['round']
item['recordedUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
data.append(item)
p.write_text(json.dumps(data,indent=2,ensure_ascii=True)+'\n')
