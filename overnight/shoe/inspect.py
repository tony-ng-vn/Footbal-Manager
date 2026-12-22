import json,gzip,sys
from pathlib import Path
base=Path(__file__).parent
for label in sys.argv[1:]:
    print(label)
    data=json.loads(gzip.decompress((base/(label+'.json.gz')).read_bytes()))
    for r in data:
        a,b=r['baseline'],r['result']
        if a['code'] not in ('same','clear') or b['code'] not in ('same','clear'):
            print(r['name'],a['code'],b['code'],r['first'].get('reason'),r['first'].get('step'),r['first'].get('region'),r['trial'].get('reason'),a.get('surfaceMm'),b.get('surfaceMm'))
    for k in ['timeMs','normalDeg','absMm','closingMps','exitDeg']:
        vals=sorted([(r['result'][k],r['name']) for r in data if r['result'].get(k)!=None],reverse=True)
        print(k,[(round(a,4),b) for a,b in vals[:4]])
    print('near wrong foot',[(r['name'],r['trial'].get('step'),r['result'].get('surfaceMm')) for r in data if 'otherLane' in r['name']])
