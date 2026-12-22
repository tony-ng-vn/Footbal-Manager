import json, sys, datetime
from pathlib import Path
p=Path(__file__).with_name('feedback.json')
rows=json.loads(p.read_text())
fields=['hypothesis','change','command','inputs','outcome','feedback','decision','next']
assert len(sys.argv)==9
rows.append(dict(round=len(rows)+1,utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),**dict(zip(fields,sys.argv[1:]))))
p.write_text(json.dumps(rows,indent=2)+'\n')
