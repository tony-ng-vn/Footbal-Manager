from pathlib import Path
import os, json, hashlib, sys, subprocess as sp
p=Path(os.environ['P'])
def sha(f): return hashlib.sha256(Path(f).read_bytes()).hexdigest()
seal=json.loads((p/'encounter/freeze.json').read_text())
assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==seal['base']
if '--initial' in sys.argv:
    for path,digest in seal['files'].items(): assert sha(path)==digest,path
    print('Source and asset fingerprints matched',len(seal['files']))
paths=['encounter/encounter.patch','encounter/solver-witness.json','encounter/replay/residual-9868816.jsonl.gz','encounter/freeze.json','timing/freeze.json']
for folder,pattern in [('timing/frozen','*'),('encounter/frozen','*'),('encounter/replay','*.jsonl.gz'),('receipts','floor-*'),('receipts','pinch-*'),('receipts','strike-audit*')]:
    paths.extend(str(x.relative_to(p)) for x in (p/folder).glob(pattern) if x.is_file())
old={path:sha(p/path) for path in sorted(set(paths))}
manifest=p/'contact/inputs.json'
if '--initial' in sys.argv:
    with manifest.open('x') as f: json.dump(old,f,indent=2)
else: assert json.loads(manifest.read_text())==old
print(len(old),'external archive and input hashes')
