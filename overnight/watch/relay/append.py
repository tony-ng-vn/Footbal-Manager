import sys,json,pathlib
p=pathlib.Path(__file__).with_name('feedback.json')
data=json.loads(p.read_text())
row=json.load(sys.stdin)
assert row['round']==len(data)+1
data.append(row)
file=p.with_suffix('.writing')
file.write_text(json.dumps(data,indent=2)+'\n')
file.replace(p)
