"""Run the supplied unfiltered reference calculation on motion-only pairs."""
from pathlib import Path
import json,sys,runpy,numpy as np
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parents[1]/'receipts'))
pressure=runpy.run_path(str(base.parents[1]/'receipts'/'pace-pressure.py'))
recount=pressure['summarize']
source=Path(sys.argv[1])
records=[]
for file in sorted(source.glob('[0-9]*.json')):
    result=json.loads((base/source.name/file.name).read_text())
    for arm,arr in zip(('stock','trial'),json.loads(file.read_text())):
        x=np.array(arr);t=x[:,0];b=x[:,1:3];p=x[:,3:].reshape(len(t),20,2)
        assert (np.diff(t)==1).all() and len(t)==61
        response=recount(t,np.zeros(len(t)),p,b)
        for series in result['speeds']:
            raw=series['raw'][arm]
            r=response['leg%d-mix0'%series['seconds']]
            assert (r['raw'],r['back'])==(raw['eligible'],raw['back']),(file,arm,r,raw)
            records.append(dict(seed=result['seed'],arm=arm,leg=series['seconds'],n=r['raw'],back=r['back']))
if source.name=='dev5':
    a=json.loads((base/'correction/2201-native-restart-invalid.json').read_text());b=json.loads((base/'dev5/2201.json').read_text())
    assert a.pop('offers')['counts']['trialStarts']==29 and b.pop('offers')['counts']['trialStarts']==189 and a==b
    assert (source.parent/'pilot2201.json').read_bytes()==(source/'2201.json').read_bytes()
    print('changed only fixed support counts and labels; byte-identical paths')
assert records
print('raw 1 Hz panels matched',len(records))
(base/(source.name+'-audit.json')).open('x').write(json.dumps(records,indent=2)+'\n')
