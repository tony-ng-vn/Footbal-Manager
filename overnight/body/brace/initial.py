import datetime,json,sys,hashlib
from dataclasses import asdict
from pathlib import Path
out=Path(__file__).parent
lab=Path('research/phase1/body/brace')
sys.path.insert(0,str(lab))
from openings import openings
from support import INITIAL
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
prev=out.parent/'next-touch'
source=json.loads((prev/'frozen.json').read_text())['source']
assert all(sha(Path(p))==v for p,v in source.items())
for p in ['support.py','openings.py','paired.py','test_support.py']:
    source[str(lab/p)]=sha(lab/p)
groups={g:[asdict(c) for c in openings(g)] for g in ['quiet','dev','validation','final','reverse','mirror']}
assert len({tuple(v for k,v in c.items() if k!='seed') for g in groups.values() for c in g})==sum(map(len,groups.values()))
target=out/'initial.json'
assert not target.exists()
target.write_text(json.dumps(dict(utc=datetime.datetime.now(datetime.UTC).isoformat(),protocol=sha(out/'PROTOCOL.md'),control=list(INITIAL),source=source,inputs=groups),indent=2)+'\n')
print(sha(target),{k:len(v) for k,v in groups.items()})
