from pathlib import Path
import sys,json,datetime
p=Path(__file__).with_name('feedback.json')
a=json.loads(p.read_text())
b=json.load(sys.stdin)
assert b['round']==len(a)+1 and all(b[k] for k in ('hypothesis','change','inputs','command','measured','feedback','decision','next'))
b['utc']=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
a.append(b)
tmp=p.with_suffix('.tmp')
tmp.write_text(json.dumps(a,indent=2,ensure_ascii=True)+'\n')
tmp.replace(p)
