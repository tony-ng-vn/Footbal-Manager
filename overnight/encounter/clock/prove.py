from pathlib import Path
import hashlib,json,subprocess,sys,os,tempfile
from datetime import datetime,timezone
C=Path(__file__).resolve().parent
D=Path('research/phase1/encounter-clock')
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def check(*args):subprocess.run([sys.executable,*args],check=True)
for file in ['preflight.py','shoe.py','freeze.py']:
    check(C/file)
check(C/'package.py','--verify')
check(C/'independent.py')
check(C/'repeat.py')
with tempfile.TemporaryDirectory(dir=C,prefix='readback-') as work:
    subprocess.run([sys.executable,D/'report.py',C/'fresh',work],stdout=subprocess.DEVNULL,check=True)
    assert {p.name:h(p) for p in Path(work).glob('*')}=={p.name:h(p) for p in (C/'report').glob('*')}
    print('Fresh report reproduced. All five generated files match byte for byte.')
assert len(json.loads((C/'feedback.json').read_text()))>=13
assert json.loads((C/'feedback.json').read_text())[:9]==json.loads((C/'feedback-dev.json').read_text())
assert not subprocess.check_output(['git','diff','--cached','--name-only'])
assert subprocess.check_output(['git','diff','--name-only']).strip()==b'src/body/controller.ts'
assert (C/'test-seal.txt').read_text().count('pass 30')==1
assert 'pass 83' in (C/'tests-all.txt').read_text() and 'fail 0' in (C/'tests-all.txt').read_text()
assert 'All 256' in (C/'linked-archive.txt').read_text()
assert 'All four' in (C/'tie.txt').read_text()
assert len(json.loads((C/'recheck.json').read_text()))==24
print('No new tracked changes or staged entries. All original files match.')
print(datetime.now(timezone.utc).isoformat())
