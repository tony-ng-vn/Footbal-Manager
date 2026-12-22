import json, sys, datetime
from pathlib import Path
p=Path(__file__).with_name("feedback.json")
all_rows=json.loads(p.read_text())
row=json.load(sys.stdin)
assert not any(r["round"]==row["round"] for r in all_rows)
row["timestampUTC"]=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
all_rows.append(row)
p.with_suffix(".tmp").write_text(json.dumps(all_rows,indent=2,ensure_ascii=True)+"\n")
p.with_suffix(".tmp").replace(p)
