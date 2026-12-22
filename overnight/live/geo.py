import json,sys
d=json.load(open(sys.argv[1]))
print({k:v for k,v in d.items() if k!='rows'})
for row in d['rows']:
 p=row['input']
 print(p['seed'],p['side'],p['mode'],p['mm'],p['phase'], ' '.join(f"{v['visible']}/{round(v['headGap']*380)}" for e in row['events'] for v in e['views'].values()))
