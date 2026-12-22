import json,sys,datetime,os
from pathlib import Path
file=Path(os.environ['A'])/'feedback.json'
rows=json.loads(file.read_text()) if file.exists() else []
data=json.load(sys.stdin)
assert set('round hypothesis change command inputs outcome feedback decision next'.split())<=set(data)
assert not any(x['round']==data['round'] for x in rows)
rows.append(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),**data))
tmp=file.with_suffix('.tmp')
tmp.write_text(json.dumps(rows,indent=2)+'\n')
tmp.replace(file)
