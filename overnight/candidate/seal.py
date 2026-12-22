"""Seal this handoff after the timed command logs the final admission."""
from pathlib import Path
import datetime as dt,hashlib,json,re
root=Path(__file__).resolve().parent
rows=[json.loads(x) for x in (root/'cpu.jsonl').read_text().splitlines()]
assert rows[-1]['job']=='seal' and rows[-1]['status']==0
assert len([x for x in rows if x['job'].startswith('browser')])==1
assert max(row['wall'] for row in rows)<40
charge=sum(max(row['charge'],row['wall']+.15) for row in rows)
start=dt.datetime(2026,12,22,11,17,32,tzinfo=dt.timezone.utc)
end=dt.datetime.now(dt.timezone.utc)
assert charge+1 < 155 and (end-start).total_seconds() < 111*60
data={'startUtc':start.isoformat(),'evidenceSealedUtc':end.isoformat(),'wallSeconds':round((end-start).total_seconds(),2),
      'wallLimitSeconds':6660,'deadlineUtc':(start+dt.timedelta(minutes=111)).isoformat(),
      'limitCpuSeconds':155,'admissions':len(rows),'admissionTTL':40,
      'longestAdmittedCommandSeconds':max(r['wall'] for r in rows),
      'reportedCPUSeconds':round(sum(r['cpu'] for r in rows),4),
      'admittedWallSeconds':round(sum(r['wall'] for r in rows),4),
      'conservativeChargeSeconds':round(charge,4),
      'closingReserveSeconds':1,'withClosingReserveSeconds':round(charge+1,4),
      'method':'Sum the larger of recorded charge or admitted wall time plus 0.15 s per admission, retroactively including jobs where shell grandchild CPU was undercounted. Reserve one additional second for sealing. This is a conservative ledger, not an operating system quota.',
      'browserAttempts':1,'browserAttemptsLimit':2,'browserReleasedCentral':'05:37:07',
      'failedAdmissions':[{'job':r['job'],'status':r['status']} for r in rows if r['status']]}
(root/'budget.json').write_text(json.dumps(data,indent=2)+'\n')
links=0
for name in ['HANDOFF.md','REVIEW.md']:
    doc=(root/name).read_text()
    assert doc.isascii()
    for a,b in re.findall(r'\]\((?:<([^>]+)>|([^)]+))\)',doc):
        link=a or b
        assert not Path(link).is_absolute() and '..' not in Path(link).parts
        assert (root/link).exists() or link=='SHA256SUMS',link
        links+=1
for f in root.rglob('*'):
    assert not f.is_symlink(),str(f)
files=sorted(p for p in root.rglob('*') if p.is_file() and p.name not in ['.DS_Store','SHA256SUMS'])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
items=''.join(sha(p)+'  '+str(p.relative_to(root))+'\n' for p in files)
(root/'SHA256SUMS').write_text(items)
for line in (root/'SHA256SUMS').read_text().splitlines():
    digest,path=line.split('  ',1)
    assert sha(root/path)==digest,path
print('Verified',links,'relative document links and',len(files),'checksums across the portable folder.')
print('HANDOFF.md',sha(root/'HANDOFF.md'))
print('SHA256SUMS',sha(root/'SHA256SUMS'))
print(json.dumps(data,indent=2))
