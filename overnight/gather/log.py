"""Append one chronological feedback record to the local array."""
import pathlib,json,datetime,sys
path=pathlib.Path(__file__).with_name("feedback.json")
previous=json.loads(path.read_text())
item=json.load(sys.stdin)
assert set(item)>={'round','hypothesis','change','inputs','command','outcome','feedback','decision','next'}
assert not any(x['round']==item['round'] for x in previous)
item['recorded']=datetime.datetime.now(datetime.timezone.utc).isoformat()
previous.append(item)
path.write_text(json.dumps(previous,indent=2,ensure_ascii=True)+'\n')
print(item['round'],item['decision'])
