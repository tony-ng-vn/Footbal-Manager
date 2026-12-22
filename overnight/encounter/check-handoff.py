"""Cross-check all delivered evidence, table derivations, project state and package metadata."""
from pathlib import Path
from datetime import datetime, timezone
import sys, os, json, re, hashlib, subprocess as sp, csv, gzip, collections as c, platform
out=Path(__file__).resolve().parent
def load(name):return json.loads((out/name).read_bytes())
def txt(name):return (out/name).read_text()
def hashfile(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def last(name):
 return next(json.loads(s) for s in txt(name).splitlines() if s.startswith('{'))
def git(*args):return sp.check_output(['git','-c','core.fsmonitor=false',*args]).decode().strip()
def near(a,b):assert abs(a-b)<.000001,(a,b)
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert git('branch','--show-current')=='t3/football-18-can-a-second-player'
assert git('diff','--name-only')=='src/body/controller.ts'
assert git('diff','--cached','--name-only')==''
assert not git('diff','--check')
assert set(git('status','--porcelain').splitlines())-{'?? .entire/'}=={'M src/body/controller.ts','?? research/phase1/'}
assert 'Encounter or broadcast: []' in txt('coordination-final.txt')
groups=['validation','broad','return','open']
seal=load('freeze.json')
assert set(groups)==set(seal['holdouts'])
assert len(seal['files'])==95 and len(seal['evidence'])==12
assert all(hashfile(p)==h for p,h in seal['files'].items())
assert all(hashfile(out/p)==h for p,h in seal['evidence'].items())
assert hashfile(out/'freeze.json')=='c264f6b80e67aab5602c48c0b8ae60aea302d3946694aa83a3239345654cb93c'
assert not any('encounter' in p.lower() and not p.startswith('research/phase1/encounter/') for p in seal['files'])
assert '76' in txt('tests.txt') and 'tests 76' in txt('tests.txt') and 'pass 76' in txt('tests.txt') and 'fail 0' in txt('tests.txt')
for name in ['tests.txt','controller-types.txt','package-verified.txt','parity-final.txt','deadline-verified.txt','replay-proof-all.txt','independent-all.txt','seal-verified.txt','skin-audit.txt','solver-witness.txt']:
 assert txt(name).rstrip().endswith('exit 0'),name
assert '42 impulses 66 later 32 over 2mm 26' in txt('parity-final.txt')
assert 'verified frozen files 35' in txt('baseline.txt')
assert load('deadline.json')==load('deadline-verified.json')
r=load('deadline.json')['rows']
assert [(v['tick'],v['choice']) for v in r]==[(12,'decline')]+[(13,'go')]*3+[(t,'decline') for t in [12,13,14,14]]
assert all(v['reason']=='too late' and v['B']['forecast']['ready'] for v in r[-2:])
assert all(v['clean'] and v['first']==r[0]['first'] for v in r)
assert sum(v['B']['credit'] and v['B']['long'] for v in r)==3
feedback=load('feedback.json')
assert [v['round'] for v in feedback]==list(range(22))
assert all(set('round hypothesis change command inputs outcome feedback decision next'.split())<=r.keys() for r in feedback)
for tool in ['report.py','fault-map.py','solver-witness.py','measurements.py']:
 sp.run([sys.executable,str(out/tool),'--check'],check=True,stdout=sp.DEVNULL)
counts=load('totals.json');allcounts=counts['overall']
seen=set();sizes=[];held=impulses=paths=invalid=stops=intervals=0;cases={}
for g in groups:
 t=load('frozen/'+g+'.json')
 check=next(json.loads(row.split(' ',1)[1])for row in txt('verify-'+g+'.txt').splitlines()if row.startswith(g+' '))
 assert check['again'] and check['arms']==t['runs'] and t['identities']==t['order']==t['repeat']==check['held']
 lo,hi=seal['holdouts'][g]
 actual=[(v['key'],v['side']) for v in map(json.loads,gzip.open(out/'frozen'/(g+'.jsonl.gz')))]
 assert actual==[(k,s) for k in range(lo,hi+1) for s in ['Right','Left']]
 assert not seen.intersection(range(lo,hi+1))
 seen.update(range(lo,hi+1))
 paths+=check['arms'];impulses+=check['applied'];invalid+=check['invalid'];stops+=check['stopped']
 intervals+=check['samples'];held+=check['held']
 cases[g]={'range':[lo,hi],'draws':t['draws'],'conditions':t['runs'],'rawImpulses':check['applied'],
  'invalid':check['invalid'],'stops':check['stopped'],'rowsHash':t['rowsHash'],'gapHash':t['gapHash'],
  'choice':{k:v for k,v in t['choice'].items() if k!='camera'}}
 if g in groups[:2]:
  assert t['choice']['gate']
  cases[g]['paired']=counts[g]['paired']
  for key in ['main','longer','valid','sharedOpportunity','bothReach','bothLaunched']:
   v=counts[g]['paired'][key]
   assert v['current']-v['base']==len(v['gains'])-len(v['losses'])==v['net']
  assert counts[g]['paired']['bothLaunched']['net']==0
assert (len(seen),paths,impulses,invalid,stops,intervals,held)==(96,2528,2492,242,14,1086822,320)
assert [allcounts[k] for k in ['n','attempts','launches','raw','cleanHits','clean','noConclusion','warned']]==[2528,4544,2124,2492,1964,2272,795,1132]
differences=list(csv.DictReader((out/'differences.csv').open()))
assert len(differences)==8 and all(v['privateTick']=='5' and v['fixedTick']=='4' and v['fixedStatus']=='refused' and v['change']=='gain' for v in differences)
assert min(round(float(v['fixedSoloGapMm']),3) for v in differences)==48.323
assert max(round(float(v['fixedSoloGapMm']),3) for v in differences)==88.767
issues=list(csv.DictReader((out/'failures.csv').open()))
assert len(issues)==256 and all(v['credited']=='False' for v in issues)
assert c.Counter(v['reason'] for v in issues)=={'missed residual entry':168,'ball and limb bounds':74,'limb envelope':14}
for v in issues:near((int(v['k'])+float(v['fraction']))/120,float(v['seconds']))
assert sum(1 for _ in csv.DictReader((out/'arms.csv').open()))==47
assert sum(1 for _ in csv.DictReader(gzip.open(out/'attempts.csv.gz','rt')))==4544
assert sum(1 for _ in csv.DictReader(gzip.open(out/'contacts.csv.gz','rt')))==2492
assert len(load('solver-witness.json')['checks'])==6
skin=load('skin-audit.json')['head']
assert [skin[k] for k in ('tested','unresolved','above','below','skinWithin2')]==[21208,0,32,8,4]
archive=last('independent-all.txt');poses=last('replay-proof-all.txt')
assert poses['n']==archive['recordings']==58 and poses['stamps']==325 and poses['impacts']==archive['splits']==105
assert archive['verified delivered sightings']==3329 and archive['verified landmark minima']==97972
assert len(load('replay/clips.json'))==33 and len(load('replay/held-out-index.json'))==16 and len(load('replay/residual-9868816-index.json'))==9
history=load('historical.json')
assert len(history)==42 and sum(q['n'] for q in history)==66 and sum(bool(q['invalid']) for q in history)==4
assert round(min(v['worst']['gap'] for v in history)*1000,3)==-72.986
patches={}
for file,n in [('encounter.patch',51),('encounter-increment.patch',35)]:
 digest=hashfile(out/file)
 assert digest in txt('REPRODUCE.md') and digest in txt('package-verified.txt')
 names=re.findall(r'^diff --git a/(.+) b/.+$',txt(file),re.M)
 assert len(names)==n and all(p.startswith('research/phase1/') or p=='src/body/controller.ts' for p in names)
 if n==35:assert all(p.startswith('research/phase1/') for p in names)
 patches[file]={'sha256':digest,'files':n,'bytes':(out/file).stat().st_size}
links=0
for p in list(out.glob('*.md'))+[Path('research/phase1/encounter/README.md')]:
 s=p.read_text('ascii')
 for target in re.findall(r'\]\(([^)]+)\)',s):
  if target.startswith('https://'):continue
  q=p.parent/target
  if q!=out/'RESULT.json':assert q.exists(),(p,q)
  links+=1
for path in ['HANDOFF.md','FAULTS.md','VIEWER.md','REPLAY.md','REPRODUCE.md','MEASUREMENTS.md','COMPUTE.md','CORRECTIONS.md']:
 assert (out/path).is_file()
t0=datetime.fromisoformat('2026-12-22T07:19:26+00:00')
t1=datetime.now(timezone.utc)
ledger=[json.loads(s)for s in txt('compute.jsonl').splitlines()]
frozen=datetime.fromisoformat(seal['created'])
runs=[r for r in ledger if any(s.endswith('/study.mjs') for s in r['cmd']) and r['cmd'][-2] in groups]
assert len(runs)==4 and all(datetime.fromisoformat(r['utc'])>frozen and r['exit']==0 for r in runs)
retests=[r for r in ledger if r['cmd'][-1]=='--repeat']
assert len(retests)==4
near(sum(r['cpu'] for r in runs),22.346350)
near(sum(r['cpu'] for r in retests),23.397275)
budget=dict(start=t0.isoformat(),checkpoint=t1.isoformat(),elapsedSeconds=round((t1-t0).total_seconds(),3),maxWallSeconds=6000,
  throughLoggedJobs=len(ledger),rawPayloadCpu=round(sum(r['cpu'] for r in ledger),6),charge=round(sum(r['charge']for r in ledger),6),cpuLimit=155,
  longestJobWall=max(r['wall'] for r in ledger),longestJobCpu=max(r['cpu']for r in ledger),
  note='Checkpoint before this receipt writer finishes. The append-only compute.jsonl includes the final job too.')
assert budget['charge']<150 and budget['longestJobWall']<38
artifact=dict(scope='headless laboratory only',base=base,tree='6cef705e027b27eab79203602bf224c6e27845b3',worktree=os.getcwd(),
  decision='replication only',advantage='All four paired gains came after refusal of the fixed request.',
  blocker='Missed second contacts, severe exit braking and visual contact error.',
  next='Use 9868816 and the shallow and historical failures in the shared interval solver. Compare against a gait-matched clock on new draws.',
  frozenAt=seal['created'],freezeSha256=hashfile(out/'freeze.json'),primary={'private':13,'fixed':9,'draws':64,'gains':4,'losses':0},
  counts=allcounts,blocks=cases,geometry=skin,archives=archive,poseChecks=poses,patches=patches,
  tests={'targeted':76,'controllerTypes':True,'rendered':False,'match':False,'freshRecomputed':True,'repeatPerPass':held,'identityPerPass':held,'orderPerPass':held},
  evidence=dict(results='MEASUREMENTS.md',source='REPRODUCE.md',traces='REPLAY.md',viewer='VIEWER.md',failures='failures.csv',firstStep='solver-witness.json',credits='differences.csv',historical='historical.json',feedback='feedback.json'),
  budget=budget)
if '--save' in sys.argv:
 assert budget['elapsedSeconds']<6000
 (out/'RESULT.json').write_text(json.dumps(artifact,indent=2)+'\n',encoding='ascii')
 skip={'compute.jsonl','verification.txt','CHECKSUMS.sha256'}
 files=[p for p in sorted(out.rglob('*')) if p.is_file() and p.name not in skip and
        not any(part.startswith('.') or part=='__pycache__' for part in p.relative_to(out).parts)]
 (out/'CHECKSUMS.sha256').write_text(''.join(hashfile(p)+'  '+str(p.relative_to(out))+'\n' for p in files),encoding='ascii')
elif (out/'RESULT.json').exists():
 prior=load('RESULT.json')
 for k in artifact:
  if k!='budget':assert prior[k]==artifact[k],k
if (out/'CHECKSUMS.sha256').is_file():
 manifest=txt('CHECKSUMS.sha256').splitlines()
 for s in manifest:
  h,p=s.split('  ',1)
  assert hashfile(out/p)==h,p
 print('Matches',len(manifest),'archived file hashes.')
print('OK. Files, reports, controls, paired differences, active body and residual reasons, all archives, feedback and',links,'local links.')
print('Payload checkpoint',json.dumps(budget))
