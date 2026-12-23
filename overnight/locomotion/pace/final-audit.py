from pathlib import Path
import datetime,hashlib,io,json,os,re,subprocess,tarfile
db=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def get(name):return json.loads((db/name).read_text())
def git(*cmd):return subprocess.check_output(['git',*cmd])
head=git('rev-parse','HEAD').decode().strip()
record=get('patch-check.json')
assert head==get('freeze.json')['base']==record['base']
assert not git('diff','--cached','--name-only')
assert git('diff','--name-only',head).splitlines()==[b'src/small-match/movement.ts']
git('diff','--check')
assert sha(db/'pace.patch')==record['sha256']
assert all(sha(Path(k))==v for k,v in record['files'].items())
assert all(sha(Path(k))==v for k,v in get('inventory.json')['prior'].items() if k!='src/small-match/movement.ts')
assert all(sha(Path(k))==v for k,v in get('freeze.json')['sources'].items())
assert all(sha(db/k)==v for k,v in get('freeze.json')['sourcePlans'].items())
assert all(sha(Path(k))==v for k,v in get('verification.json')['rawTrajectories'].items())
steps=get('feedback.json')
assert len(set(str(a['round']) for a in steps))==len(steps) and steps[-1]['round']=='13-reproduction'
links=0
for name in ['HANDOFF.md','MEASUREMENTS.md']:
    doc=(db/name).read_text('ascii')
    for k in re.findall(r'\]\(([^)]+)\)',doc):
        if not k.startswith('https://') and k!='audit-final.json':
            assert (db/k).is_file(),(name,k)
            links+=1
held=get('held-out.json')
assert len(held['seeds'])==8 and held['runs']==16
assert [(x['keys'],x['stock'],x['trial'],x['prevented'],x['new']) for x in held['midpoints']]==[(582,80,80,0,0),(141,40,40,0,0)]
assert held['defence']['delay']['entry']['max']==0 and held['defence']['delay']['entry']['lost']==0
assert get('verification.json')['rolls']['fresh']['paired']['receiver to defender']==4
assert len(get('failed-contact.json')['adverse'])==4
assert len(get('recount.json')['counts'])==88
log=[json.loads(row) for row in (db/'cpu.jsonl').read_text().splitlines()]
assert any(r['label']=='tsc-pace' and r['exit']==0 for r in log)
assert max(r['wall'] for r in log)<45
used=sum(r['charge'] for r in log)
assert used<137
now=datetime.datetime.now(datetime.timezone.utc)
start=datetime.datetime(2026,12,22,8,6,56,tzinfo=datetime.timezone.utc)
assert (now-start).total_seconds()<80*60
# Discard only our temporary indexed source export after checking every byte.
dump=Path('artifacts/phase1/pace/pinned-export')
tmp=dump.parent/'pinned.index'
if dump.exists():
    archive=git('archive',head,'--','src','research/contact/drills.ts','tests/small-engine.test.ts','tests/small-movement.test.ts','package.json')
    with tarfile.open(fileobj=io.BytesIO(archive)) as tree:
        expected={x.name:hashlib.sha256(tree.extractfile(x).read()).hexdigest() for x in tree if x.isfile()}
    expected.update(record['files'])
    actual={str(p.relative_to(dump)):sha(p) for p in dump.rglob('*') if p.is_file()}
    assert all(not p.is_symlink() for p in dump.rglob('*'))
    assert expected==actual
    assert subprocess.check_output(['git','diff','--cached','--name-only',head],env=dict(os.environ,GIT_INDEX_FILE=str(tmp.resolve())))==b''
    for name in actual:(dump/name).unlink()
    for p in sorted(dump.rglob('*'),reverse=True):p.rmdir()
    dump.rmdir()
    tmp.unlink()
files=['pace.patch','HANDOFF.md','MEASUREMENTS.md','feedback.json','protocol.md','additional.md','freeze.json','recount.json','held-out.json','verification.json','signed.json','failed-contact.json','support-check.json','patch-check.json','final-dev-summary.json','validation-summary.json','confirmation-summary.json','pinned-tests.log','targeted.log']
item=dict(utc=now.isoformat(),elapsedSeconds=round((now-start).total_seconds(),1),completedBeforeThisAudit=len(log),
          cpuBeforeThisAudit=round(sum(r['cpu'] for r in log),4),chargedBeforeThisAudit=round(used,4),
          includeAuditBy='Use the final entry of cpu.jsonl for this audit, recorded after this script exits.',
          maxCPU=max(r['cpu'] for r in log),maxBatchWall=max(r['wall'] for r in log),maxRSS=max(r['rss'] for r in log),
          head=head,verifiedSourceFiles=len(record['files']),feedbackRecords=len(steps),existingLocalLinks=links,
          rawSeriesPairs=22,temporaryExportRemoved=not dump.exists(),documents={k:sha(db/k) for k in files})
with (db/'audit-final.json').open('x') as f:json.dump(item,f,indent=2)
print({k:v for k,v in item.items() if k!='documents'})
