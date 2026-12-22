import json,sys,datetime
from pathlib import Path
p=Path(__file__).with_name('feedback.json')
rows=json.loads(p.read_text())
record=json.load(sys.stdin)
assert record['round']==1+len(rows)
assert all(record.get(key) for key in ('hypothesis','change','command','inputs','measured','feedback','decision','next'))
record['utc']=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
rows.append(record)
tmp=p.with_suffix('.tmp')
tmp.write_text(json.dumps(rows,indent=2,ensure_ascii=True)+'\n')
tmp.replace(p)
