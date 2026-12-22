import os,sys,json,hashlib
from pathlib import Path
O=Path(os.environ['O'])
work=Path(sys.argv[1])
assert work.parent.resolve()==O.resolve() and work.name.startswith('repeat-')
targets=[O/p for p in ('receipt-2201.json.gz','witness.json','inspection.csv','early.json')]
targets.extend(O/'results'/p for p in ('proof.json','original.json','original.csv','heldout.json','heldout.csv'))
if sys.argv[2:]==['--prefixes']:
    targets.extend(sorted((O/'checks').glob('original-*.json')))
for target in targets:
    observed=work/target.name
    assert observed.is_file() and not observed.is_symlink()
    assert observed.read_bytes()==target.read_bytes(),target
    print(target.name,hashlib.sha256(observed.read_bytes()).hexdigest())
print('Identical files:',len(targets))
for target in targets: (work/target.name).unlink()
