import json,gzip,sys
from pathlib import Path
C=Path(__file__).resolve().parent
for name in sys.argv[1:]:
    data=[json.loads(line) for line in gzip.open(C/(name+'.jsonl.gz'))]
    for condition in data[0]['cases']:
        rows=[r['cases'][condition] for r in data]
        print(condition,'n',len(rows)//2)
        for arm in rows[0]['arms']:
            branches=[r['arms'][arm] for r in rows]
            pairs=[t['pair'] for t in branches]
            print(arm,[v['A']['tick'] if v['A']['status']=='launch' else v['A']['status'] for v in pairs[::2]],'paired',*[sum(m['metrics'][k] and n['metrics'][k] for m,n in zip(branches[::2],branches[1::2])) for k in ['pressure','legacyUseful','clear','clean','projection','strictSolo']])
        if 'cues' in rows[0]:print('cues',[v['cues'] for v in rows[::2]])
    print('tail',[(r['key'],r['side'],arm,w['pair']['tail']) for r in data for arm,w in r['cases']['original']['arms'].items() if w['pair']['tail']][:4])
