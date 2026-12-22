"""Extract only release and lane parameters. This file never reads an outcome."""
import gzip, hashlib, json, os, sys
from pathlib import Path
data=(Path(os.environ['H'])/'final/fresh.json.gz').read_bytes()
assert hashlib.sha256(data).hexdigest()=='8a0adc234570dd2e6dad3f37def415a19ca01c6255213db0c1130f1ab8e4f2c7'
source=[row['start'] for row in json.loads(gzip.decompress(data))]
labels={9881512:'High delivery',9881544:'Change of speed',9881572:'Before the bounce',9881532:'Slow graze'}
selected=[]
for key,label in labels.items():
    values,=[s for s in source if s['key']==key and s['arm']=='active']
    fields=['pace','phase','side','distance','lane','speed','angle','height','delay','other']
    assert sorted(values)==sorted(fields+['key','arm'])
    assert set(values['other'])==set('id pace phase side delay openAt arm x y angle'.split())
    selected.append([key,label,{f:values[f] for f in fields}])
text='// Only physical starting conditions from shoe/held.mjs. No events or poses.\nexport const challenges='+json.dumps(selected,indent=2)+'\n'
path=Path(os.environ['W'])/'starts.mjs'
if sys.argv[1:]==['--write']:
    assert path.read_text().endswith('export const challenges=[]\n')
    path.write_text(text)
assert path.read_text()==text
print(len(selected),'releases only',hashlib.sha256(text.encode()).hexdigest())
