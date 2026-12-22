"""Validate local delivery without staging or changing the project or frozen records."""
import datetime,hashlib,json,os,re,subprocess
from pathlib import Path
C=Path(__file__).resolve().parent
V=C.parent
D=V.parent
def git(*a):
    return subprocess.check_output(['git',*a],text=True,env={**os.environ,'GIT_OPTIONAL_LOCKS':'0'}).strip()
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def read(f):
    return json.loads((C/f).read_text())
pack=read('pack.json')
old=read('frozen-pack.json')
assert git('rev-parse','HEAD')==pack['base']==old['base']
branch=git('branch','--show-current')
assert branch in (C/'HANDOFF.md').read_text() and branch
assert not git('status','--porcelain','--','src')
assert not git('diff','--cached','--name-only','--','research/phase1/validation')
remote=git('ls-remote','origin','refs/heads/coordination').split()[0]
assert remote==git('rev-parse','origin/coordination')
expected={'validation.patch':'59df34f7665ae619c0764cd59fe2f7efc131e3ddfd4420cc555d0ad27fe5207d',
'HANDOFF.md':'c302e4ceb71d4e7be0b9efe682404b89ee7e73633475845de33e8c3cdb8135bf',
'feedback.json':'fb3039a19baba41cc31d1ce93d24d050d2c20fc392cb289b06331cda08070b7c'}
for k,v in expected.items():assert sha(V/k)==v,k
for which,prefix,folder in [(pack,'','scorer'),(old,'frozen-','frozen')]:
    assert which['fullTree']==which['incrementalTree']
    assert sha(C/(prefix+'validation.patch'))==which['fullSHA']
    assert sha(C/(prefix+'increment.patch'))==which['incrementSHA']
    assert (C/(prefix+'validation.patch')).read_bytes()==(V/'validation.patch').read_bytes()+(C/(prefix+'increment.patch')).read_bytes()
    for f,h in which['files'].items():
        assert sha(C/folder/f)==h,f
        if not prefix: assert sha(Path(f))==h,f
assert sha(C/'clock-correction.patch')==pack['correctionSHA']
for f in [C/'plans.sha256',C/'freeze.sha256',V/'freeze.sha256']:
    for row in f.read_text().splitlines():
        value,p=row.split('  ',1)
        root=C if f.name=='plans.sha256' else C/'frozen' if f.parent==C else Path.cwd()
        assert sha(root/p)==value,p
for f in ['HANDOFF.md','feedback.json','candidate.sh','score.sh']:
    assert (C/f).read_text().isascii(),f
for f in pack['files']:
    if '/causal-cover/' in f: assert Path(f).read_text().isascii(),f
links=re.findall(r'\]\(([^)]+)\)',(C/'HANDOFF.md').read_text())
for link in links:
    if not link.startswith('https://') and link!='receipt.json':
        assert (C/link).is_file(),link
for script in ['candidate.sh','score.sh']:
    subprocess.run(['bash','-n',C/script],check=True)
payload=(C/'HANDOFF.md').read_text().split('~~~sh')[2].split('~~~')[0]
subprocess.run(['bash','-n'],input=payload,text=True,check=True)
entries=read('feedback.json')
assert len(entries)>=20 and all('decision' in f and 'outcome' in f for f in entries)
log=[json.loads(l) for l in (C/'cpu.jsonl').read_text().splitlines()]
total=round(sum(l['cpu'] for l in log),5)
assert total==log[-1]['total'] and total<115
assert all(l['cpu']<42 and l['wall']<42 for l in log)
assert read('verified/clock-audit.json')['otherChangesExcludingFinalFrame']==0
assert read('verified/gaps.json')['scoreVersionsCannotMix']
assert read('verified/readout.json')['unchangedExceptVersion']
assert read('verified/stress.json')['hold']['safety']=='reject'
assert read('verified/stress.json')['hold']['oldAggregate']
assert read('verified/compare.json')['diagnostic']['checks']['commitment']==False
assert read('verified/readout.json')['sameControlsAndStress']
now=datetime.datetime.now(datetime.timezone.utc)
elapsed=(now-datetime.datetime(2026,12,22,9,28,50,tzinfo=datetime.timezone.utc)).total_seconds()
assert elapsed<80*60
manifest=[]
for p in sorted(C.rglob('*')):
    if p.is_file() and p.name not in ('manifest.sha256','cpu.jsonl','receipt.json','receipt.log'):
        manifest.append(sha(p)+'  '+str(p.relative_to(C)))
(C/'manifest.sha256').write_text('\n'.join(manifest)+'\n')
report={'checkedAtUTC':now.isoformat(),'elapsedSeconds':round(elapsed,2),'batchesBeforeReceipt':len(log),
 'cpuBeforeReceipt':total,'maxBatchCpu':max(l['cpu'] for l in log),'maxBatchWall':max(l['wall'] for l in log),
 'remainingReservedOverheadSeconds':10,'exactMeter':'cpu.jsonl includes the receipt on completion',
 'base':pack['base'],'branch':branch,'coordination':remote,'originalUntouched':expected,'combinedTree':pack['fullTree'],
 'fullSHA256':pack['fullSHA'],'incrementSHA256':pack['incrementSHA'],'restoredSourceFiles':len(pack['files']),
 'feedbackRecords':len(entries),'linksCheckedLocally':sum(not k.startswith('https://') and k!='receipt.json' for k in links),
 'manifestItems':len(manifest),'manifestSHA256':sha(C/'manifest.sha256')}
(C/'receipt.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
