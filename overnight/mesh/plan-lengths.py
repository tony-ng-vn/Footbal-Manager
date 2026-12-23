import json,gzip,os
from pathlib import Path
d=Path(os.environ['D'])
for variant in ['plans','base']:
    c=json.loads(gzip.decompress((d/'data'/('9894601-'+variant+'.json.gz')).read_bytes()))
    i,row=next((i,r) for i,r in enumerate(c['passes']) if r['eligible'])
    print(c['setup'],len(c['passes']),i,row['selection'],row.get('excluded'))
    if 'surface' in row:
        s=row['surface']
        print(row['release'],row['old'],s['intervals'],s['outcome'],(s.get('pair') or {}).get('time'),s['end']['at'])
        print('first event keys',list((s.get('first') or {}).keys()))
for i,row in enumerate(json.loads((d/'results/paired.json').read_bytes())):
    s=row['r']
    print(i,row['actor'],s['intervals'],s['outcome'],(s.get('pair') or {}).get('time'),s['end']['at'])
