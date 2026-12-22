import json,sys,os
from pathlib import Path
path=Path(__file__).with_name('feedback.json')
items=json.loads(path.read_text())
entry=json.load(sys.stdin)
assert set(items[0])==set(entry) and entry['round'] not in [e['round'] for e in items]
items.append(entry)
tmp=path.with_suffix('.tmp')
tmp.write_text(json.dumps(items,indent=2)+'\n')
os.replace(tmp,path)
