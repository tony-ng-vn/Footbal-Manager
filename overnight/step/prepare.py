"""Make an isolated, digest-pinned copy of just the archived inputs."""
from pathlib import Path
from hashlib import sha256
import os, subprocess, json
r = Path(os.environ['S'])
source = r.parent/'transfer'
pins = {
    'later/later-full.patch':'7924597e8b21d95ab5e05b1b9873240e2eb781302f4067226dabde1913862d43',
    'later/freeze.json':'f6ba1772700bb20c84dafc2d0448366b82611238a5ff996df83b51ae20fa45da',
    'receipt-2201.json.gz':'887220172aec2b4afa150e47cc6a4f44f926466cb49262ddccd655b3041ab0eb',
    'original.json.gz':'948fa7dbb2b80e9fc8f02af07b54ea47eb29365369d99974d790939152d99bd8',
    'results/original.csv':'83a1bc72c34fef132fabe1e5c036c82c194ca4b3af8dd0e1dd40f75ea6678d93',
    'later/data/original.csv':'84b4c9bafa3fee4153f691b1107629c0f321ca4dc2e3531d348371be57112d62',
}
head = subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
assert head=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
for file,digest in pins.items():
    data=(source/file).read_bytes()
    assert sha256(data).hexdigest()==digest
    dest=r/'inputs'/file
    dest.parent.mkdir(exist_ok=True,parents=True)
    if not dest.exists():
        with dest.open('xb') as f: f.write(data)
    assert dest.read_bytes()==data
    print(file,digest,len(data))
print('base',head,'motion',sha256(Path('public/motion/actions.bin').read_bytes()).hexdigest())
print('plan',sha256((r/'protocol.md').read_bytes()).hexdigest())
