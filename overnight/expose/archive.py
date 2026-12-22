"""Extract existing historical evidence, without running any study."""
from pathlib import Path
import json, hashlib
out=Path(__file__).resolve().parent
source=out.parent/'validation/acceptance/r4.json'
data=source.read_bytes()
rows=[x for x in json.loads(data)['history'] if x['seed']==9860124]
assert len(rows)==8
examples=[r for r in rows if r['wait']==r['shift']==0]
assert len(examples)==2
assert {x['mirror'] for x in examples}=={True,False}
assert all(r['stock']['control']=='home-7' and r['stock']['tick']==85 and r['joint']['control'] is None and r['joint']['tick']==120 and
           r['stock']['touches'][0]==r['joint']['touches'][0] and r['stock']['touches'][4]['time']<4.05<r['joint']['touches'][4]['time'] for r in examples)
assert sum(r['outcome']=='loss' for r in rows)==2
result={'source':'../validation/acceptance/r4.json', 'sha256':hashlib.sha256(data).hexdigest(),
        'scope':'Archival 2v1 version difference only. No simulation or inclusion in expose.',
        'unaltered':examples,'neighborLabels':[dict(mirror=r['mirror'],wait=r['wait'],shift=r['shift'],outcome=r['outcome']) for r in rows if r not in examples]}
text=json.dumps(result,indent=2)+'\n'
target=out/'historical-9860124.json'
if target.exists(): assert target.read_text()==text
else: target.write_text(text)
print(result['scope'], result['sha256'])
