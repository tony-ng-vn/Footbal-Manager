import json, gzip,sys
from pathlib import Path
from collections import Counter
base=Path(__file__).parent
def read(label):
    return json.loads(gzip.decompress((base/(label+'.json.gz')).read_bytes()))
def look(label):
    data=read(label)
    print(label,Counter((r['group'],r['first'].get('region',r['first']['kind'])) for r in data))
    for r in data:
        a=r['first']
        ends=r.get('endpointsMm') or []
        interior=ends and all(x is not None and x>0 for x in ends)
        if interior or r['baseline']['code'] not in ('clear','same') or r['result']['code'] not in ('clear','same') or 'otherLane' in r['name']:
            print(r['name'], a.get('name'),a['kind'],a.get('region'),round(a.get('step',0),6),
                r['baseline']['code'],r['result']['code'],[round(x,4) if x!=None else '-' for x in ends],
                r['result'].get('surfaceMm'),r['first'].get('reason'))
    for group in set(r['group'] for r in data):
        hits=[r for r in data if r['group']==group and r['first']['kind']=='hit']
        print(group, len(hits),'interior',sum(bool(r.get('endpointsMm')) and min(x or -1 for x in r['endpointsMm'])>0 for r in hits),
          'nearest clear',sorted([(o['nearMm'],r['name']) for r in data if r['group']==group for o in r['other'] if o.get('nearMm')])[:3])
if __name__=='__main__':
    for n in sys.argv[1:]:look(n)
