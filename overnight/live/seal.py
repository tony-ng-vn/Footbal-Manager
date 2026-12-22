"""Save fixed receipts once and verify every delivered byte without a second browser."""
from pathlib import Path
from hashlib import sha256
from datetime import datetime,timezone
from subprocess import run
import json, os, re, sys
root=Path(__file__).resolve().parent
manifest=root/'SHA256SUMS'
ledger=root/'cpu.jsonl'
resources=root/'evidence/resources.json'
digest=lambda b:sha256(b).hexdigest()
rows=[json.loads(row) for row in ledger.read_text().splitlines()]
start=datetime.fromisoformat('2026-12-22T09:19:53+00:00')
now=datetime.now(timezone.utc)
charged=sum(r['charge'] for r in rows)
assert all(r['charge']==max(r['cpu'],r['wall']) and r['wall']<42 for r in rows)
assert charged<190
assert sum(r['test']=='browser' for r in rows)==1
assert not (root/'test1.html').exists() and not (root/'test2.html').exists()
def save():
    assert not manifest.exists() and not resources.exists()
    assert (now-start).total_seconds()<125*60
    record=dict(opened=start.isoformat(),snapshot=now.isoformat(timespec='seconds'),
        elapsedSeconds=round((now-start).total_seconds(),2),wallLimitSeconds=125*60,
        cpuLimitSeconds=200,guardedPayloadCeiling=190,batchTTL=42,ledgerRows=len(rows),
        directChildCPU=round(sum(r['cpu'] for r in rows),4),
        chargedSeconds=round(charged,4),longestPayloadSeconds=max(r['wall'] for r in rows),
        failedJobs=[r['test'] for r in rows if r['status']],browserJobs=1,
        ledgerPrefixSHA256=digest(ledger.read_bytes()),
        accounting='Charges use the larger of elapsed or direct child CPU seconds per admitted payload. The Chrome tree had its own sampled 27 CPU second limit. The snapshot ends before sealing. Later checks append to the ledger.')
    with resources.open('x') as f:print(json.dumps(record,indent=2),file=f)
    files=sorted(p for p in root.rglob('*') if p.is_file() and p not in (manifest,ledger) and p.name!='.DS_Store')
    assert not any(p.is_symlink() for p in files)
    with manifest.open('x') as f:
        for p in files:print(digest(p.read_bytes())+'  '+str(p.relative_to(root)),file=f)
def verify():
    snapshot=json.loads(resources.read_text())
    prefix=b''.join(ledger.read_bytes().splitlines(keepends=True)[:snapshot['ledgerRows']])
    assert digest(prefix)==snapshot['ledgerPrefixSHA256']
    files={p for p in root.rglob('*') if p.is_file() and p not in (manifest,ledger) and p.name!='.DS_Store'}
    saved={}
    for line in manifest.read_text().splitlines():
        value,name=line.split('  ',1)
        file=root/name
        assert file in files and file not in saved and digest(file.read_bytes())==value,name
        saved[file]=value
    assert set(saved)==files
    links=[]
    for p in root.rglob('*.md'):
        content=p.read_text('ascii')
        for value in re.findall(r'\]\(([^)]+)\)',content):
            target=value.strip('<>').split('#')[0]
            if target.startswith('https://'):continue
            assert (p.parent/target).is_file(),target
            links.append(target)
    run(['shasum','-a','256','--quiet','-c',manifest.name],cwd=root,check=True)
    print('Verified',len(files),'fixed files,',sum(p.stat().st_size for p in files),'bytes and',len(links),'local document links.')
    print('Manifest SHA-256',digest(manifest.read_bytes()))
    print('Recorded',snapshot['ledgerRows'],'jobs,',snapshot['chargedSeconds'],'s charged,',snapshot['elapsedSeconds'],'s elapsed through snapshot.')
if '--create' in sys.argv:save()
verify()
