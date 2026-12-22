"""Close or verify the fixed evidence. The metering wrapper appends after the payload exits."""
import json,hashlib,datetime,sys,re,gzip,subprocess
from pathlib import Path
A=Path(__file__).resolve().parent
now=datetime.datetime.now(datetime.timezone.utc)
start=datetime.datetime.fromisoformat('2026-12-22T09:50:28+00:00')
def sha(blob):return hashlib.sha256(blob).hexdigest()
def h(path):return sha(path.read_bytes())
def j(path):return json.loads((A/path).read_bytes())
def reader(name):
 with gzip.open(A/(name+'.jsonl.gz'),'rt') as stream:
  for line in stream:yield json.loads(line)
def testlog(file,n):
 text=(A/file).read_text()
 assert '# pass '+str(n)+'\n' in text and '# fail 0\n' in text and '# skipped 0\n' in text
f=j('freeze.json');p=j('patches.json')
assert h(A/'freeze.json')=='7b74d1be539154cb3a4794bda33bcb820cbd5a76b3e895b77e43a29c75f515a0'
assert h(A/'freeze.json')==(A/'locked.txt').read_text().strip().split()[-1]
for name,digest in p['sha256'].items():assert h(A/name)==digest
assert f['base']==p['base'] and p['timingTree']==f['archivedTree']
for k,v in f['files'].items():assert h(Path(k))==v,k
for k,v in f['evidence'].items():assert h(A/k)==v,k
assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()==p['base']
assert not subprocess.check_output(['git','diff','--cached','--name-only'])
assert subprocess.check_output(['git','diff','--name-only']).decode().splitlines()==['src/body/controller.ts']
testlog('tests.txt',55);testlog('strike.txt',5)
feedback=j('feedback.json')
assert [x['round'] for x in feedback]==list(range(18))
assert all(set(['hypothesis','change','command','inputs','outcome','feedback','decision','next'])<=x.keys() for x in feedback)
assert feedback[10]['utc']<f['frozen']<feedback[11]['utc']
gate=j('gate.json')
assert not gate['advance'] and not gate['addedSecond']
groups=f['groups']
metrics=j('metrics.json')
tot={};paths=steps=impulses=0
assert groups==['validation','cross','follow','unseen','head','slowFollow']
for name,expected,first,count in zip(groups,[(1,0),(1,3),(0,1),(3,4),(5,5),(11,10)],[9883400,9883500,9883600,9883700,9883800,9883600],[16,32,32,32,16,32]):
 s=j(name+'.json')
 t=metrics[name]
 assert (s['pairs']['reserve']['forward'],s['pairs']['clock']['forward'])==expected
 assert s['draws']==count and all(q['next']==0 for q in s['totals'].values())
 keys=set()
 for row in reader(name+'-events'):
  k=(int(row['key']),row['side'],row['arm'])
  assert k not in keys and first<=k[0]<first+count and k[1] in ['Right','Left'] and k[2] in f['arms']
  assert row['startGapMm']>0 and not row['rejected'] and row['steps']==240
  keys.add(k);paths+=1;steps+=row['steps'];impulses+=len(row['events'])
 assert len(keys)==count*14
 tot[name]=dict(draws=count,firstForwardDrivenLongNext=s['pairs'],launches={k:r['launched'] for k,r in s['totals'].items()},reserveVsClock=t['reserveVersus']['clock'],reserveRawSecondWarnings=t['arms']['reserve']['warnings']['rawSecond'])
assert (paths,steps,impulses)==(2240,537600,1249)
a=j('replay/index.json')['manifest']+j('replay/lift-index.json')['manifest']
assert len(a)==52 and len({x['name'] for x in a})==52
assert sum(len(x['events']) for x in a)==40 and sum(bool(x['stop']) for x in a)==5
for b in ['examples','second','fresh','lift']:
 for i,c in enumerate(reader('replay/'+b)):
  rec=next(x for x in a if x['bundle']==b and x['line']==i+1)
  assert c['name']==rec['name'] and rec['path']==c['measure']['path'] and len(c['frames'])==241
  assert any(x['name']==c['name'].rsplit('/',1)[0]+'/stride' for x in a)
assert len(j('matched-plants.json'))==len(j('pose-diagnostic.json'))==54
assert all(x['mix']==y['active'] and x['leg']==y['passive'] and x['path']==y['path'] for x,y in zip(j('pose-diagnostic.json'),j('matched-plants.json')))
assert sum(x['support']['fullMm'] is None for x in reader('plant-details'))==2
with gzip.open(A/'ledger.csv.gz','rt') as stream:assert sum(1 for x in stream)==4427
assert (A/'final-recheck.txt').read_text().endswith('status 0\n')
for name in ['frozen-recheck','repeat-controls','repeat','final-preflight','replay-check','patch-check']:
 assert (A/(name+'.txt')).read_text().endswith('status 0\n'),name
links=0
for source in [*A.glob('*.md'),Path('research/phase1/across/README.md')]:
 doc=source.read_text('ascii')
 for ref in re.findall(r'\]\(([^)]+)\)',doc):
  if ref.startswith('https://'): continue
  if ref in ['RESULT.json','CHECKSUMS.sha256']:continue
  path=source.parent/ref.split('#')[0]
  assert path.exists(),(source.name,ref)
  links+=1
print('Verified',paths,'paths,',steps,'steps,',impulses,'impulses, 60 tests, 18 feedback entries, 52 clips, 54 matched poses and',links,'local links.')
cost=(A/'compute.jsonl').read_bytes()
jobs=[json.loads(x) for x in cost.splitlines()]
assert all(e['cpu']<35 and e['wall']<35 and e['charge']>=max(e['cpu'],e['wall']) for e in jobs)
assert min(e['utc'] for e in jobs if any(x.endswith('/frozen.mjs') for x in e['args']))>f['frozen']
charged=sum(e['charge'] for e in jobs)
assert abs(charged-jobs[-1]['cumulative'])<1e-7 and charged<134
verify='--verify' in sys.argv
if not verify:
 assert (now-start).total_seconds()<5400
 receipt=dict(study='across',stage='closed local lab',decision='Keep the trigger out of the match and check the planted shoe during the kick blend.',base=p['base'],timingTree=p['timingTree'],resultTree=p['resultTree'],
  sha256={**p['sha256'],'freeze.json':h(A/'freeze.json'),'feedback.json':h(A/'feedback.json'),'ledger.csv.gz':h(A/'ledger.csv.gz')},
  started=start.isoformat(),frozen=f['frozen'],assembled=now.isoformat(),wallSecondsToAssembly=(now-start).total_seconds(),
  costBeforeReceipt=dict(cpuSeconds=sum(e['cpu'] for e in jobs),admittedBatches=len(jobs),maxBatchSeconds=max(e['wall'] for e in jobs),chargedSeconds=charged,bytes=len(cost),sha256=sha(cost),method='Per admitted payload, max of child CPU and elapsed time plus 55 ms. Final receipt jobs append to compute.jsonl. Outside launcher overhead is not directly metered.'),
  budget=dict(cpuSeconds=145,chargeCeilingBeforeReserve=134,wallSeconds=5400,wrapperSeconds=35,payloadSeconds=31),
  previousChecks=dict(archiveBlobs=27,dependencies=5,files=35,priorClipSteps=10080,priorImpulses=66),
  frozenComparison=tot,decisionCheck=gate,
  testsPassed=60,feedbackEntries=len(feedback),frozenPaths=paths,steps=steps,impulses=impulses,
  replay=dict(clips=52,endpoints=12532,impulses=40,cutoffs=5,invalidSuffixImpulses=1,pairedControls=22),
  developmentWitness='phase2.7/phase22/Right/clock and Left with matched stride, 284 and 291 ms. Longer support failed.',
  matchedSupport='Whole shoe lower bound over the same full anchor linked to action mix in 32 distinct main paths and 22 dependent slow paths.',
  constraints='No graphics, browser, publication, shared installation, default gameplay, contact or body change in the increment. No second decision, opponent or human velocity estimate.')
 with (A/'RESULT.json').open('x') as out:json.dump(receipt,out,indent=2);out.write('\n')
def checks():
 return ''.join(h(q)+'  '+str(q.relative_to(A))+'\n' for q in sorted(A.rglob('*')) if q.is_file() and q.name not in {'compute.jsonl','CHECKSUMS.sha256'})
if not verify:
 with (A/'CHECKSUMS.sha256').open('x') as dest: dest.write(checks())
stored=j('RESULT.json')
meter=stored['costBeforeReceipt']
assert sha(cost[:meter['bytes']])==meter['sha256']
assert stored['frozenComparison']==tot and stored['steps']==steps
expected=(A/'CHECKSUMS.sha256').read_text()
assert checks()==expected
print('Checked',len(expected.splitlines()),'fixed files plus the ledger prefix.',len(jobs),'prior payloads,',round(sum(r['cpu'] for r in jobs),3),'CPU seconds and',round(charged,3),'seconds charged through the preceding batch.')
print('Assembled',stored['assembled'],'elapsed seconds',round(stored['wallSecondsToAssembly'],3))
