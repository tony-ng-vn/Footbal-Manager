import json, pathlib, sys, time
f=pathlib.Path(__file__).with_name('feedback.json')
old=json.loads(f.read_text())
row=dict(round=len(old),utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
for k,v in zip(('hypothesis','change','command','inputs','outcome','feedback','decision','next'),sys.stdin.read().strip().splitlines(),strict=True):
    row[k]=v
old.append(row)
tmp=f.with_suffix('.new')
tmp.write_text(json.dumps(old,indent=2)+'\n')
tmp.replace(f)
