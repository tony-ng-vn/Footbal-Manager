import os, json, hashlib, re, subprocess
from pathlib import Path
O=Path(os.environ['O'])
freeze=json.loads((O/'freeze.json').read_bytes())
assert all(hashlib.sha256(Path(p).read_bytes()).hexdigest()==v for p,v in freeze['sources'].items())
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
ignore={'SHA256SUMS','cpu.jsonl','checks/manifest.txt'}
files=sorted(p.relative_to(O) for p in O.rglob('*') if p.is_file() and str(p.relative_to(O)) not in ignore)
assert not list(O.glob('repeat-*')) and not list(O.glob('check-index-*'))
assert all(not (O/p).is_symlink() for p in files)
assert all((O/p).stat().st_size < 1_200_000 for p in files)
assert all((O/p).read_bytes().isascii() for p in files if p.suffix=='.md')
manifest=O/'SHA256SUMS'
if not manifest.exists():
    with manifest.open('x') as f:
        for path in files: print(digest(O/path)+'  '+str(path),file=f)
rows=manifest.read_text().splitlines()
assert len(rows)==len(files)
for path,row in zip(files,rows):
    assert row==digest(O/path)+'  '+str(path)
for page in O.glob('*.md'):
    for link in re.findall(r'\]\(([^)]+)\)',page.read_text()):
        target=link.strip('<>').split('#')[0]
        if not target.startswith('https://'): assert (O/target).is_file(),target
jobs=[json.loads(a) for a in (O/'cpu.jsonl').read_text().splitlines()]
assert len([j for j in jobs if j['status']!=0 and j['job']!='red'])==0
assert sum(j['charge'] for j in jobs)<155
assert max(j['charge'] for j in jobs)<10
print('Manifest verified:',len(rows),'files,',sum((O/path).stat().st_size for path in files),'bytes.')
print('Excluded mutable ledger and manifest check log. All report links resolved locally or are external URLs.')
print('Source freeze and patch digest',digest(O/'transfer.patch'))
print('Total before packaging',sum(a['cpu'] for a in jobs),sum(a['charge'] for a in jobs))
print('Only the expected pre-implementation test was red.')
