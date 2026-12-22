"""Bind the application and its inputs before the held-out perturbations."""
from pathlib import Path
from hashlib import sha256
import json,os,sys,time,subprocess
out=Path(os.environ['S'])
w=Path(os.environ['W'])
p=Path(os.environ['P'])
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def digest(f):return sha256(Path(f).read_bytes()).hexdigest()
assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()==base
inherited=json.loads((p/'live/patch-audit.json').read_text())['fileDigests']
assert len(inherited)==91
for path,h in json.loads((p/'shoe/freeze.json').read_text())['files'].items():
    if path.startswith('research/phase1/shoe/'): inherited[path]=h
assert len(inherited)==121
for path,h in inherited.items():assert digest(path)==h,path
entries={str(f):digest(f) for f in sorted(w.iterdir()) if f.suffix in ['.mjs','.html','.css'] and f.name!='bounds.mjs'}
assert len(entries)==22
files=['Inspect the pass.html','protocol.md','evidence/proof2.json.gz','evidence/browser2/browser.json',
    'evidence/browser2/readings.json.gz','evidence/expected2.json.gz']
artifacts={path:digest(out/path) for path in files}
if (out/'packaging.json').exists():
    # This is the earlier freeze. Validate the credit-only delta against
    # both original byte strings, then compare using their tested hashes.
    subprocess.run([sys.executable,'-B',out/'credit.py'],check=True)
    before=json.loads((out/'freeze.json').read_text())
    entries[str(w/'index.html')]=before['source'][str(w/'index.html')]
    artifacts[files[0]]=before['artifacts'][files[0]]
assert artifacts[files[0]]=='3487951dffd40d1535f1e4e8023465d97eeac1a35afa97f6397d722207321c40'
assert json.loads((out/files[3]).read_text())['file']==artifacts[files[0]]
motion=digest('public/motion/actions.bin')
assert motion=='487f0f8edeac780e084d9cbee33186f9f301765539ddfce1937a8079e57e6a08'
data=dict(base=base,motion=motion,inherited=inherited,source=entries,artifacts=artifacts)
path=out/'freeze.json'
if sys.argv[1:]==['--freeze']:
    assert not (out/'evidence/held.json.gz').exists()
    with path.open('x') as f:json.dump(dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),**data),f,indent=2)
saved=json.loads(path.read_text())
print('Frozen',saved.pop('utc'),len(inherited),'unchanged and',len(entries),'new source files,',motion,digest(path))
assert saved==data
