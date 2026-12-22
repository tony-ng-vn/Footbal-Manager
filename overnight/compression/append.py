from pathlib import Path
import json,sys,time
p=Path(__file__).with_name('feedback.json')
rows=json.loads(p.read_text())
row=json.load(sys.stdin)
assert not any(r['round']==row['round'] for r in rows)
assert set('round hypothesis change command inputs outcome feedback decision next'.split())<=row.keys()
row['utc']=time.strftime('%FT%TZ',time.gmtime())
rows.append(row)
p.write_text(json.dumps(rows,indent=2,ensure_ascii=True)+'\n')
