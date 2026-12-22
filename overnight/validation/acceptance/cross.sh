set -euC
python3 "$K/independent.py" "$A/r3.json" > "$A/r3-fractions.json"
python3 - <<'PY'
from pathlib import Path
import json,os,sys
sys.path.insert(0,os.environ['K'])
from independent import excess
A=Path(os.environ['A'])
records=json.loads((A/'r3.json').read_text())['rows']
targets=[next(r for r in records if r['sign']==1 and r['label']=='front' and r['delta']>1),
         next(r for r in records if r['sign']==1 and r['label']=='negative-new' and r['test']['sign']>0 and not r['test']['joint'])]
out=[]
for p in targets:
    a=[r for r in records if r['label']==p['label'] and r['sign']==1 and r['forward']==p['forward'] and 'test' in r and r['input']['shift']==p['input']['shift'] and r['intended']==p['intended']]
    if p['label']=='negative-new':
        a=[r for r in records if r['label']==p['label'] and r['sign']==1 and r['forward']==p['forward']]
    for item in a:
        out.append(dict(excess=str(excess(item['input'])),row=item))
        print(item['label'], item['forward'],item['intended'],float(excess(item['input'])),item['stock']['x'],item['joint']['x'])
(A/'r3-minimal.json').write_text(json.dumps(out,indent=2)+'\n')
PY
