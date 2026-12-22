import pathlib, json, sys, datetime, os
p=pathlib.Path(os.environ['RUNLINE_OUT'])/'feedback.json'
r=json.loads(sys.stdin.read())
rows=json.loads(p.read_text())
assert r['round']==len(rows)
r['recorded']=datetime.datetime.now(datetime.timezone.utc).isoformat()
rows.append(r)
t=p.with_suffix('.part')
t.write_text(json.dumps(rows,indent=2)+'\n')
t.replace(p)
