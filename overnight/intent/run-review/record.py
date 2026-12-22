import json, sys, datetime
from pathlib import Path
base = Path(__file__).parent
log = base / 'feedback.json'
rows = json.loads(log.read_text())
row = json.loads(sys.argv[1])
assert all(r['round'] != row['round'] for r in rows)
row['savedUTC'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
for key in ['hypothesis','singleChange','command','inputs','outcome','feedback','decision','nextChange']: assert row.get(key)
rows.append(row)
tmp = log.with_suffix('.tmp')
tmp.write_text(json.dumps(rows, indent=2, allow_nan=False)+'\n')
tmp.replace(log)
