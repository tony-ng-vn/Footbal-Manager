from pathlib import Path
import json
out = Path(__file__).parent
for scenario in ('rolling','moving'):
    runs=[json.loads((out/'pressure'/mode/'artifacts/contact/receiving'/scenario/'extended/control.json').read_text()) for mode in ('stock','candidate')]
    for size in ('small','free'):
        keys=('pass','met','arrived','control','clean','repeat')
        for group in sorted({str(v['spec'].get('pressure',v['spec'].get('gap'))) for v in runs[0]}):
            def select(l,sign):
                return [item[size] for item in l if item['sign']==sign and str(item['spec'].get('pressure',item['spec'].get('gap')))==group]
            a,b=map(lambda l:select(l,1),runs)
            ar,br=map(lambda l:select(l,-1),runs)
            fields=['first','kind','action','next','actionAtTouch',*keys]
            changes=lambda left,right:sum(any(x.get(k)!=y.get(k) for k in fields) for x,y in zip(left,right))
            fieldsums=lambda rows:[sum(x.get(k,0) for x in rows) for k in keys]
            print(scenario,size,group,len(a),'stock',fieldsums(a),'patch',fieldsums(b),'paired categoricals changed',changes(a,b),'rotated',changes(ar,br),'mirrors',changes(a,ar),changes(b,br))
            if size=='free':
                for item in runs[1]:
                    if item['sign']<0 or str(item['spec'].get('pressure',item['spec'].get('gap')))!=group: continue
                    r=item[size]
                    if (group=='inside' and r.get('pass')) or (group=='2.2' and not r.get('control')):
                        print('example',item['j'],{k:r.get(k) for k in ['first','kind','action','time','at','next','actionAtTouch','controlTime','clean','repeat','gap','impulse','exit','vertical']})
