import json,pathlib,sys
p=pathlib.Path(__file__).resolve().parent.parent/'feedback.json'
log=json.loads(p.read_text())
row=json.load(sys.stdin)
assert row['round']==len(log)+1
log.append(row)
p.write_text(json.dumps(log,indent=2)+'\n')
