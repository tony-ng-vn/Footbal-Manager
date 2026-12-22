"""Record both mirrors of the discordant gains and the positive and negative controls."""
import json,gzip
from pathlib import Path
c=Path(__file__).resolve().parent
allrows=[json.loads(line) for p in sorted((c/'fresh').glob('*.jsonl.gz')) for line in gzip.open(p)]
selected=[9884007,9884212,9884231,9884206,9884017,9884240,9884400,9884402,9884218]
evidence=[]
for r in allrows:
    if r['key'] not in selected:continue
    right=r['side']=='Right'
    for name,q in r['cases'].items():
        if name!='original' and not (r['key']==9884400 and name=='late' or r['key']==9884402 and name in ['faster','slower']): continue
        item={'key':r['key'],'side':r['side'],'condition':name,'spec':r['spec']}
        for label in ['chosen','retry','fixed','once5','rival']:
            if label!='rival' and label not in q['arms']:continue
            w=None if label=='rival' else q['arms'][label]
            p=w['pair'] if w else q['rival']
            a=p.get('A',p['B'])
            m=p['marker']
            e=m['events'][0] if m['events'] else {}
            item[label]=dict(command=a,who=e.get('who'),contact=e,bodyStop=m['stop'],markerInvalid=m['invalid'],
                transfer=a['frozen']['credit'],cut=p['cut'],shoe=p['shoe'],seq=m['seq'],
                metrics=w['metrics'] if w else None,solo=w['solo']['marker']['events'] if w else None)
            if label in ['fixed','once5'] or (not right and r['key'] not in (9884007,9884218,9884231)):continue
            print(r['key'],r['side'][0],name,label,a['status'],a.get('tick'),a.get('reason'),m['seq'],
                  'support',e.get('through'),round(e.get('contactMm') or 0,3),e.get('failures'),
                  'use',a['frozen']['credit'],'pressure',w and w['metrics']['pressure'],
                  'mm',round(p['shoe']['mm'] or 0,4),'cut',(p['cut'] or {}).get('reason'))
        evidence.append(item)
with (c/'examples.jsonl.gz').open('wb') as f:
    f.write(gzip.compress(''.join(json.dumps(r,separators=(',',':'))+'\n' for r in evidence).encode(),mtime=0))
