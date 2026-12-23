"""Independent recount with the coordinator's original function, unmodified."""
from pathlib import Path
import json, sys, runpy, hashlib
import numpy as np
out=Path(__file__).resolve().parent
receipts=out.parents[1]/'receipts'
sys.path.insert(0,str(receipts))
source=receipts/'pace-pressure.py'
pressure=runpy.run_path(str(source))['summarize']
base=Path('artifacts/phase1/pace')
rows=[]
for folder in ['final-dev','validation-normal','validation-reverse','confirmation-normal','confirmation-reverse']:
    data=out/folder if folder=='final-dev' else out.joinpath(*folder.split('-'))
    samples=base/folder
    assert {f.name for f in data.glob('[0-9]*.json')}=={f.name for f in samples.glob('[0-9]*.json')}
    for file in sorted(samples.glob('[0-9]*.json')):
        result=json.loads((data/file.name).read_text())
        for arm,ar in zip(('stock','trial'),json.loads(file.read_text())):
            x=np.array(ar)
            t=x[:,0]
            b=x[:,1:3]
            p=x[:,3:].reshape(len(t),20,2)
            assert (np.diff(t)==1).all() and len(t)==61
            actual=pressure(t,np.zeros(len(t)),p,b)
            for band in result['speeds']:
                old=band['raw'][arm]
                new=actual['leg%d-mix0'%band['seconds']]
                assert (new['raw'],new['back'])==(old['eligible'],old['back']),(file,arm,old,new)
                rows.append(dict(group=folder,seed=result['seed'],direction=result['direction'],arm=arm,
                                 leg=band['seconds'],eligible=new['raw'],back=new['back']))
assert len(rows)==88
print(len(rows),'raw comparisons exact')
with (out/'recount.json').open('x') as f:
    json.dump(dict(source=str(source),digest=hashlib.sha256(source.read_bytes()).hexdigest(),counts=rows),f,indent=2)
