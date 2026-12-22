from pathlib import Path
import json,sys,os
target=Path(os.environ['G'])/'feedback.json'
entries=json.loads(target.read_text())
item=json.load(sys.stdin)
assert item['round']==len(entries)+1
entries.append(item)
target.write_text(json.dumps(entries,indent=2)+'\n')
