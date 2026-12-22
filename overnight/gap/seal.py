"""Check the handoff and seal the original files once. Run inside run.sh."""
from pathlib import Path
from hashlib import sha256
import json
import os
import re
import struct
import subprocess
import time
import zlib

g = Path(__file__).resolve().parent
os.chdir(g)
manifest = Path('SHA256SUMS')
assert not manifest.exists()
get = lambda name: json.loads(Path(name).read_text())
digest = lambda f: sha256(Path(f).read_bytes()).hexdigest()
page = Path('Where is the boot.html')
assert page.stat().st_size == 631906 and digest(page) == '66444f260a0c7016e5258187fc6cbca56873c09c03d5f3b598d7459d27cf4560'
assert digest('gap.patch') == '5ea07240e0257bb730fccdf34750faa8c7c026bd15bca3344801c839aaf92c39'
trial = get('evidence.json')
assert trial['base'] == 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert trial['incident']['time'] == 6.050787320338174
assert trial['incident']['time'] == get('isolation.json')['time']
assert len(trial['inputs']) == 8
for name, value in trial['inputs'].items():
    assert digest(g.parent/'transfer'/name) == value, name
rows = get('feedback.json')
assert len(rows) >= 4
for i, row in enumerate(rows, 1):
    assert row['round'] == i
    assert all(row[k].strip() for k in ('hypothesis','change','inputs','command','measured','feedback','decision','next','utc'))
handoff = Path('HANDOFF.md').read_text('ascii')
for item in re.findall(r'\]\(([^)]+)\)', handoff):
    name = Path(item.strip('<>'))
    if str(name) not in ('SHA256SUMS','checks/usage.json'):
        assert name.is_file(), name
assert 'Original checkout status is unchanged.' in Path('checks/repeat.txt').read_text()
assert '# pass 4' in Path('checks/repeat.txt').read_text()
assert '# fail 0' in Path('checks/repeat.txt').read_text()
assert digest('checks/comparison.png') != digest('checks/control.png')
for stem in ('comparison','control','stock','gait','noEvents'):
    data = Path('checks',stem+'.png').read_bytes()
    expected = (728,683) if stem in ('comparison','control') else (880,700)
    assert data.startswith(b'\x89PNG\r\n\x1a\n')
    assert struct.unpack('>II',data[16:24]) == expected, stem
    at = 8
    while at < len(data):
        n = int.from_bytes(data[at:at+4],'big')
        end = at+8+n
        assert zlib.crc32(data[at+4:end]) == int.from_bytes(data[end:end+4],'big')
        at = end+4
    assert data[-8:-4] == b'IEND' and at == len(data)
jobs = [json.loads(line) for line in Path('cpu.jsonl').read_text().splitlines()]
assert max(row['seconds'] for row in jobs) < 19
assert sum(row['charge'] for row in jobs) < 60
assert all(row['exit'] == 0 or row['job'] in ('inversion-red','build') for row in jobs)
usage = dict(utc=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
             measuredJobs=len(jobs), largestAdmittedWallS=max(row['seconds'] for row in jobs),
             measuredChildCpuS=round(sum(row['cpu'] for row in jobs),5),
             chargedS=round(sum(row['charge'] for row in jobs),5),
             internalMeterLimitS=63, allowanceCpuS=70, perJobWallLimitS=19,
             note='Before seal. The separate repeat-cpu.jsonl includes the seal and subsequent checks. Higher of wall and child CPU, plus 0.20 s per admitted task. T3 checks count time holding the slot. Queue waiting is excluded.')
Path('checks/usage.json').write_text(json.dumps(usage,indent=2)+'\n')
paths = sorted(Path('.').rglob('*'))
assert not any(p.is_symlink() for p in paths)
names = [p for p in paths if p.is_file() and p.name not in ('SHA256SUMS','repeat-cpu.jsonl')]
assert all('\n' not in str(p) and '\\' not in str(p) for p in names)
with manifest.open('x') as file:
    for name in names:
        file.write(digest(name)+'  '+str(name)+'\n')
subprocess.run(['sha256sum','--check','--quiet',str(manifest)],check=True)
print(len(names),'files verified,',sum(p.stat().st_size for p in names),'bytes,',len(rows),'feedback rounds.')
print('Bundle manifest',digest(manifest))
print(usage)
