import json,sys,datetime
from pathlib import Path
path=Path(__file__).with_name('feedback.json')
rows=json.loads(path.read_text())
items=json.load(sys.stdin)
for item in (items if type(items)==list else [items]):
    assert all(x in item for x in ('round','hypothesis','change','command','inputs','outcome','feedback','decision','next'))
    assert not any(x['round']==item['round'] for x in rows)
    rows.append(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),**item))
path.write_text(json.dumps(rows,indent=2)+'\n')
