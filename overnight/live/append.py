from pathlib import Path
import json,sys
f=Path(__file__).with_name('feedback.json')
rows=json.loads(f.read_text())
item=json.load(sys.stdin)
assert set(('hypothesis','change','command','inputs','outcome','source','feedback','decision','next'))<=item.keys()
assert item['round']==len(rows)+1
rows.append(item)
f.write_text(json.dumps(rows,indent=2)+'\n')
