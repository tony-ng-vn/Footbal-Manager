from pathlib import Path
import json,os,gzip
out=Path(os.environ['O'])
data=json.loads(gzip.decompress((Path(os.environ['F'])/'traces.json.gz').read_bytes()))
mesh=json.loads((out/'evidence/skin.json').read_text())
for s,run in data['sides'].items():
    print(s)
    for name,c in run['cases'].items():
        m=c['metrics']
        print(name,'launched',m['launched'],'gaps',round(m['gapMm'],4),'time, side, marker error mm, signed surface gap mm',[(round(i['step']/120,7),i['side'],round(i['posedErrorMm'],5),round(i['surface']['gapMm'],5)) for i in mesh[s][name]])
        if name=='reference':print({k:m[k] for k in ['travel','rootSpeed','exitBrake','brakeStep','rejoin','rig']})
logs=[json.loads(line) for line in (out/'cpu.jsonl').read_text().splitlines()]
print(len(logs),sum(x['cpu'] for x in logs),sum(x['charge'] for x in logs),max(x['wall'] for x in logs))
