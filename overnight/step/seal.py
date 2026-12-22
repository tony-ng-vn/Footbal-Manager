"""One-time packaging only. Run through the shared slot from the checkout."""
import csv, datetime, hashlib, json, os, re, resource, signal, sys
from pathlib import Path

resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
signal.alarm(2)
sys.dont_write_bytecode=True
sys.argv.append('--check')
from verify import audit, checksum, read, s, sha, check

assert s==Path(__file__).resolve().parent and sys.flags.optimize==0
for name in ('resources.json','SHA256SUMS','repeat-cpu.jsonl','sealed-ledger'):
    assert not (s/name).exists(), name
assert (s/'trials.csv').is_file() and (s/'findings.json').is_file()
assert not any(p.is_symlink() for p in s.rglob('*'))
for name in ['HANDOFF.md','CHECKS.md']:
    doc=(s/name).read_text('ascii')
    for path in re.findall(r'\]\(([^)]+)\)',doc):
        assert path in {'resources.json','SHA256SUMS'} or (s/path).is_file(),path
feedback=read('feedback')
assert [v['round'] for v in feedback]==list(range(20))
assert all(all(v.get(k) for k in ['hypothesis','change','command','inputs','measured','feedback','decision','next']) for v in feedback)
ledger=[json.loads(line) for line in (s/'cpu.jsonl').read_text().splitlines()]
assert ledger[-1]['job']=='repeat-route'
assert all(row['limit']<=13 and max(row['elapsed'],row['cpu'])<15 for row in ledger)
assert {row['job'] for row in ledger if row['exit']}=={'red','arm-crossing','grade-approach','package'}
assert all((s/'checks'/(row['job']+'.txt')).is_file() for row in ledger)
repeats={r['job'][7:] for r in ledger if r['job'].startswith('repeat-') and not r['exit']}
assert repeats==set('tests patch verify focal short approach home away sight-focal sight-approach corrections audit-focal refinement arm-crossing release-pair route stance-focal stance-home stance-away'.split())
for item in ['repeat-tests','focal-tests']:
    tap=(s/'checks'/(item+'.txt')).read_text()
    assert '# pass 7' in tap and '# fail 0' in tap
check()
audit()
assert len(read('results/route'))==5
assert [v['velocityError'] for v in read('results/route')]==[0,None,0,None,None]
charged=round(sum(r['charge'] for r in ledger),6)
assert charged==59.689756 and charged+2.2<75
account=dict(startUTC='2026-12-22T12:49:39Z',lastExperimentalCheckUTC=ledger[-1]['utc'],
    originalAdmittedJobs=len(ledger),originalFailedJobs=[r['job'] for r in ledger if r['exit']],
    originalCPUSeconds=round(sum(r['cpu'] for r in ledger),6),originalChargedSeconds=charged,
    longestAdmittedElapsedSeconds=max(r['elapsed'] for r in ledger),
    originalRepeats=sorted(repeats),sealUTC=datetime.datetime.now(datetime.timezone.utc).isoformat(),
    resumption='User requested completion after interruption. Only documentation, static checks and packaging resumed.',
    sealMaximumSeconds=2,sealOverheadAllowanceSeconds=.2,totalChargeUpperBoundSeconds=round(charged+2.2,6),
    assignedCPUSeconds=75,queueTTLSeconds=125,slot='slot.py',workers=1)
with (s/'resources.json').open('x') as f:
    json.dump(account,f,indent=2)
    f.write('\n')
items=sorted(p for p in s.rglob('*') if p.is_file())
lines=''.join(f'{sha(p)}  {p.relative_to(s)}\n' for p in items)
assert len(items)==len(lines.splitlines())
with (s/'SHA256SUMS').open('x') as f:
    f.write(lines)
checksum()
for p in items:
    h=hashlib.new('sha256')
    with p.open('rb') as f:
        for chunk in iter(lambda:f.read(4096),b''): h.update(chunk)
    assert f'{h.hexdigest()}  {p.relative_to(s)}\n' in lines,p
print('Verified all sealed evidence, original charged seconds',charged,'including seal at most',account['totalChargeUpperBoundSeconds'])
