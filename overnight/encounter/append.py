import sys,json
from pathlib import Path
p=Path(__file__).with_name('feedback.json')
rows=json.loads(p.read_text())
row=json.load(sys.stdin)
assert set('round hypothesis change command inputs outcome feedback decision next'.split())<=row.keys()
assert row['round']==len(rows)
rows.append(row)
p.write_text(json.dumps(rows,indent=2)+'\n')
