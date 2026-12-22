from pathlib import Path
import json,sys,hashlib,datetime
from dataclasses import asdict
out=Path(__file__).parent
lab=Path('research/phase1/body/brace')
sys.path.insert(0,str(lab))
from settling import fixtures
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(out/'frozen.json')=='164c93a93b0329dcc4d9ee442f9809fc30a45e422dfe277857ee5cf0a927eb13'
assert all(sha(Path(k))==v for k,v in json.loads((out/'frozen.json').read_text())['source'].items())
assert not (out/'extra-freeze.json').exists()
r=dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),main=sha(out/'frozen.json'),protocol=sha(out/'SETTLE.md'),
       source=sha(lab/'settling.py'),inputs=[asdict(c) for c in fixtures()])
(out/'extra-freeze.json').write_text(json.dumps(r,indent=2)+'\n')
print(r['utc'],sha(out/'extra-freeze.json'))
