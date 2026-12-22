"""Verify the retained evidence in place. Write SHA256SUMS only on first explicit seal."""
from pathlib import Path
from datetime import datetime,timezone
from hashlib import sha256
from urllib.parse import unquote
import json,re,subprocess,sys
S=Path(__file__).resolve().parent
assert sys.argv[1:] in (['--seal'],['--check'])
def digest(p):
    return sha256(p.read_bytes()).hexdigest()
def read(name):
    return json.loads((S/name).read_text())
for key,h in read('RESULT.json')['hashes'].items():
    assert digest(S/key)==h,key
for key,h in read('reserve-seal.json')['inputs'].items():
    assert digest(S/key)==h,key
for key,h in read('freeze.json')['evidence'].items():
    assert digest(S/key)==h,key
for key,h in read('freeze.json')['files'].items():
    assert digest(Path(key))==h,key
stored=S/'compute-through-verification.jsonl'
assert digest(stored)==read('account.json')['frozenLedgerSha256']
assert (S/'compute.jsonl').read_bytes().startswith(stored.read_bytes())
assert len(read('feedback.json'))==38
assert 'Verified 1336 cohort rows and 13 evidence hashes.' in (S/'checks/verified.txt').read_text()
assert 'No staged changes.' in (S/'checks/verified.txt').read_text()
manifest=S/'SHA256SUMS'
skip={'SHA256SUMS','compute.jsonl','checks/sealing.txt','checks/sealed-check.txt'}
count=0
for filename in ['HANDOFF.md','METHOD.md','FAILURES.md','REPRODUCE.md']:
    contents=(S/filename).read_text(encoding='ascii')
    for dest in re.findall(r'\]\(([^)]+)\)',contents):
        if dest.startswith(('https://','http://')):continue
        link=unquote(dest.split('#')[0])
        assert (S/link).exists() or link=='SHA256SUMS',(filename,link)
        count+=1
    for shell in re.findall(r'~~~sh\n(.*?)\n~~~',contents,re.S):
        subprocess.run(['/bin/bash','-n'],input=shell.encode(),check=True)
print('Local document links checked',count,'and all shell examples parsed.')
paths=sorted(p for p in S.rglob('*') if p.is_file() and str(p.relative_to(S)) not in skip and p.name!='.DS_Store')
assert all(not p.is_symlink() for p in paths)
def entries():
    return ''.join(digest(p)+'  '+str(p.relative_to(S))+'\n' for p in paths).encode('ascii')
payload=entries()
if sys.argv[1]=='--seal':
    with manifest.open('xb') as f:f.write(payload)
assert manifest.read_bytes()==payload==entries()
print('Verified',len(paths),'files,',sum(p.stat().st_size for p in paths),'bytes, manifest SHA-256',digest(manifest))
ledger=[json.loads(x) for x in (S/'compute.jsonl').read_text().splitlines()]
print('Before this bookkeeping job',len(ledger),'admissions, CPU',round(sum(r['cpu'] for r in ledger),6),
    'charge',round(sum(r['charge'] for r in ledger),6),'UTC',datetime.now(timezone.utc).isoformat())
