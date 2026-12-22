"""Check the existing receipts and seal the output after all run.sh jobs finish."""
from pathlib import Path
import csv,datetime,hashlib,json,os,re,resource,sys,time
from urllib.parse import unquote,urlsplit
resource.setrlimit(resource.RLIMIT_CPU,(3,3))
out=Path(__file__).resolve().parent
root=Path.cwd()
assert os.getpriority(os.PRIO_PROCESS,0)>=10
assert not os.path.lexists('node_modules')
def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()
def receipt(file):
    return json.loads((out/file).read_text())
def validate(folder,manifest):
    rows=(folder/manifest).read_text().splitlines()
    for line in rows:
        key,name=line.split('  ',1)
        assert sha(folder/name)==key,name
    return len(rows)
old=validate(out.parent,'SHA256SUMS')
prior=validate(out.parent/'stance','SHA256SUMS')
assert [old,prior]==[27,173]
manifest=out/'SHA256SUMS'
final=out/'final-check.json'
links=0
for name in ['HANDOFF.md','VERIFICATION.md']:
    text=(out/name).read_text()
    assert text.isascii()
    for href in re.findall(r'\]\(([^)]+)\)',text):
        path=out/unquote(urlsplit(href).path)
        assert path in [manifest,final] or path.is_file(),href
        links+=1
audit=receipt('patch-audit.json')
frozen=receipt('../stance/patch-audit.json')['fileDigests']
assert len(frozen)==65 and len(audit['fileDigests'])==91
for p,h in {**audit['fileDigests'],**frozen}.items():
    assert sha(root/p)==h
for file,s in audit['patches'].items():
    assert sha(out/file)==s['sha256']
assert (out/'stance-release.patch').read_bytes()==(out.parent/'stance/stance.patch').read_bytes()+(out/'stance-release-increment.patch').read_bytes()
feedback=receipt('feedback.json')
assert len(feedback)==11
for i,r in enumerate(feedback,1):
    assert r==receipt('rounds/round-%02d.json'%i)
guide=receipt('guide.json')
for key,name in [('pageSha256','Stance.html'),('videoSha256','Stance.mp4')]:
    assert sha(out/name)==guide[key]
hardware=receipt('hardware-1.json')
assert not hardware['errors'] and hardware['html']==guide['pageSha256']
assert hardware['sourceAudit']['filmViews']==660 and hardware['guard']['seconds']<31
assert not any((out/'film').glob('*.part*'))
assert len(list((out/'stills').glob('*.jpg')))==9 and len(list((out/'film').glob('check-*.jpg')))==14
assert guide['decoded']==guide['packetCount']==guide['presentationTimesChecked']==330
assert guide['framePeriodMs']==50 and guide['filmSeconds']==16.5 and guide['hardwareDecode']
frames=list(csv.DictReader((out/'timeline.csv').read_text().splitlines()))
assert len(frames)==330
assert all(float(r['filmSeconds'])==i/20 and float(r['periodSeconds'])==.05 for i,r in enumerate(frames))
assert [int(r['frame']) for r in frames if r['hold']=='true']==list(range(301,321))
assert receipt('film/visibility.json')['samples']==2160 and receipt('film/visibility.json')['below15']==0
assert receipt('all-guides.json')['intersections']==0
assert receipt('frustum-final.json')['failures']==[]
assert receipt('repeat.json')['maxSkinErrorMm']==0
assert 'pass 45' in (out/'checks/regress.log').read_text()
assert 'Project TypeScript passed' in (out/'checks/regress.log').read_text()
assert 'Earlier checksums, frozen data, render sources, page and time map match.' in (out/'checks/postcheck.log').read_text()
assert 'Both source patches reproduce byte for byte.' in (out/'checks/postcheck.log').read_text()
ledger=[json.loads(l) for l in (out/'cpu.jsonl').read_text().splitlines()]
charge=sum(v['charge'] for v in ledger)
assert charge+3<130 and all(v['wall']<39 and v['status']==0 for v in ledger)
assert len([v for v in ledger if v['name'].startswith('hardware')])==1
utc=datetime.timezone.utc
start=datetime.datetime(2026,12,22,10,13,47,tzinfo=utc)
now=datetime.datetime.now(utc)
seconds=round((now-start).total_seconds(),2)
assert 0<seconds<78*60
summary=dict(utcStart=start.isoformat(),utcSeal=now.isoformat(),elapsedSeconds=seconds,limitSeconds=4680,
             checkout=str(root),base=audit['base'],output=str(out),receiptJobs=len(ledger),
             admittedChildCpuSeconds=round(sum(v['cpu'] for v in ledger),4),conservativeLedgerSeconds=round(charge,3),
             sealCpuLimitSeconds=3,cpuBudgetSeconds=130,peakJobWallSeconds=max(v['wall'] for v in ledger),
             registeredTTLSeconds=39,chromeAttempts=1,browserSlotReleased=True,priorViewerEntries=old,
             priorStanceEntries=prior,previousSourceMatches=len(frozen),currentSourceMatches=len(audit['fileDigests']),
             patchAudit=audit['patches'],pairedTree=audit['tree'],strictReversals=audit['strictForwardAndReverse'],
             realIndexUnchangedDuringTests=audit['unchangedRealIndex'],temporaryDependencyLinkRemoved=True,
             feedbackRounds=len(feedback),localLinks=links,tests=45,typecheck=True,hardwareDecode=True,frames=len(frames),
             framePeriodMs=50,durationSeconds=16.5,renderedWorldPoints=hardware['sourceAudit']['worldPoints'],
             filmRulerChecks=2160,sha256={k:sha(out/k) for k in ['Stance.html','Stance.mp4','timeline.json','guide.json']})
final.write_text(json.dumps(summary,indent=2)+'\n')
files=sorted(f for f in out.rglob('*') if f.is_file() and f!=manifest and f.name!='.DS_Store')
assert not any(f.is_symlink() for f in files)
manifest.write_text(''.join(sha(f)+'  '+str(f.relative_to(out))+'\n' for f in files))
assert validate(out,'SHA256SUMS')==len(files)
print('Sealed',len(files),'files. Checked',links,'local links and',old+prior,'earlier entries.')
print('UTC',now.isoformat(),'elapsed',seconds,'seconds. CPU accounting',round(charge,3),'plus at most 3 s for sealing.')
print('Full source',audit['tree'],'movie',summary['sha256']['Stance.mp4'])
