import pathlib, json, sys
directory = pathlib.Path(__file__).parent
feedback = directory/'feedback.json'
rows = json.loads(feedback.read_text())
source = directory/sys.argv[1]
item = json.loads(source.read_text())
assert item['round']==len(rows)+1
rows.append(item)
feedback.write_text(json.dumps(rows,indent=2,ensure_ascii=True)+'\n')
source.unlink()
