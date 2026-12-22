from pathlib import Path
import json,sys
d=Path(__file__).resolve().parent
f=d/'feedback.json'
a=json.loads(f.read_text())
v=json.load(sys.stdin)
assert v['round']==len(a)+1
assert all(v.get(k) for k in ['hypothesis','change','command','inputs','outcome','feedback','decision','next'])
a.append(v)
(d/'rounds'/('round-%02d.json'%len(a))).write_text(json.dumps(v,indent=2)+'\n')
f.write_text(json.dumps(a,indent=2)+'\n')
