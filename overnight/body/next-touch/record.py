import json,sys,datetime
from pathlib import Path
p=Path(__file__).with_name("feedback.json")
items=json.loads(p.read_text()) if p.exists() else []
entry=json.loads(sys.argv[1])
assert all(k in entry for k in ("round","hypothesis","change","command","inputs","measured","feedback","decision","next"))
assert not any(x["round"]==entry["round"] for x in items)
entry.update(utc=datetime.datetime.now(datetime.UTC).isoformat(),cpu_through_previous_job_s=round(sum(json.loads(line)['cpu_s'] for line in p.with_name("cpu.jsonl").read_text().splitlines()),5))
items.append(entry)
p.write_text(json.dumps(items,indent=2,allow_nan=False)+'\n')
