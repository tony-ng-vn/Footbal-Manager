"""Copy three read-only numerical reference modules, with import prefixes shifted one level."""
import hashlib,json,os,re,sys
from pathlib import Path
C=Path(__file__).resolve().parent
source=C.parent.parent/'shoe/shoe-increment.patch'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='c9bde4371c626f519eaa732ade96c7a2bf2b2778b0a35a36ca0c9e8e3bc8e2ca'
frozen=json.loads((source.parent/'freeze.json').read_text())
out=Path(os.environ['D'])/'shoe'
out.mkdir(exist_ok=True)
chunks=source.read_text().split('diff --git ')[1:]
for name in ['isolate.mjs','path.mjs','reference.mjs']:
    key='research/phase1/shoe/'+name
    part,=[x for x in chunks if x.startswith('a/'+key+' b/'+key+'\n')]
    data=''.join(line[1:] for line in part.splitlines(True) if line.startswith('+') and not line.startswith('+++ '))
    value=hashlib.sha256(data.encode()).hexdigest()
    assert value in json.dumps(frozen), key
    changed=data.replace("from '../","from '../../")
    assert changed.replace("from '../../","from '../")==data
    target=out/name
    if '--extract' in sys.argv:
        with target.open('x') as f: f.write(changed)
    assert target.read_text()==changed
    print(key,value,'exact except import depth',hashlib.sha256(changed.encode()).hexdigest())
