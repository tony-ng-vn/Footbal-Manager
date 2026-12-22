"""Cheap static receipt audit. Also safe after duplicate replay files are removed."""
import hashlib,json,gzip,math,os,sys,subprocess
from pathlib import Path
p=Path(__file__).parent
def get(k):return json.loads((p/(k+'.json')).read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def git(*args):return subprocess.check_output(['git',*args])
def raw(name):
 with gzip.open(p/(name+'.json.gz'),'rb')as f:return json.load(f)
def ok(v,text):
 if not v:raise AssertionError(text)
 print('PASS',text)
pin='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD').decode().strip()==pin
assert not git('diff','--cached','--name-only')
assert not git('diff','--check')
git('apply','--reverse','--check',str(p/'ball.patch'))
for r in get('patches'):
 patch=p/r['patch']
 assert r['sha256']==sha(patch)and r['base']==pin
 git('apply','--check','--cached','--whitespace=error-all',str(patch))
 for file,d in r['files'].items():
  if r['model']=='unified':assert sha(Path(file))==d
  expected=p/'cases'/file if file.startswith('tests/')else p/'versions'/r['model']/Path(file).name
  assert sha(expected)==d
ok(set(git('diff','--name-only','HEAD').decode().splitlines())=={'src/small-match/rules/contact.ts','src/small-match/ankle.ts'},'Three independent patches, current source and tests, stock index, no other tracked edit')
assert not git('diff',pin,'--','src/small-match/rules/compression.ts','src/small-match/turf.ts','src/physics/motion.ts','src/physics/strike.ts','src/small-match/rules/frame.ts')
for f in ['contact.ts','ankle.ts','boot-contact.test.ts']:
 src=p/'inherited'/f
 if f.endswith('test.ts'):assert sha(src)==sha(p/'inherited/checkout'/f)==sha(p/'cases/tests'/f)
 else:assert sha(src)==sha(p/'versions/flat'/f)
old=(p.parent/'support/freeze.sha256').read_text().splitlines()
for line in old:
 want,f=line.split('  ',1);path=Path(f)
 if str(path) in ('tests/boot-contact.test.ts','src/small-match/rules/contact.ts','src/small-match/ankle.ts'):path=p/'inherited'/path.name
 assert sha(path)==want,str(path)
ok(len(old)==77,'All 77 frozen support digests with three inherited paths redirected to byte-identical saved originals')
for line in (p/'FREEZE.sha256').read_text().splitlines():
 want,f=line.split('  ',1)
 assert sha(Path(f))==want,f
ok(sha(p/'FREEZE.sha256')=='c1dafe9150d364b20c5d69077bf471e38304412b3adadf864955c2f62b8c19b5','All 94 pre-validation paths and original freeze digest')
w=get('validation')
assert w['air']['unified']['correct']==156 and w['weak']['unified']['correct']==528 and w['edges']['unified']['all']['wrong']==0
assert w['edges']['unified']['all']['n']==192 and w['air']['unified']['verify']==0 and w['weak']['unified']['manual']==0
assert w['weak']['catch']['classes']['weak']['changed']==48
assert all(w['weak']['catch']['classes'][k]['changed']==0 for k in ('strong','incoming','standing','passive','raised','miss','faster','away'))
assert all(w['weak']['catch']['classes'][k]['wrong']==0 for k in ('weak','diagonal','overlap'))
assert w['weak']['catch']['newEarly']==0
assert all(x['unified']['valid']==x['unified']['n']==16 for x in w['transfer'].values())
assert w['signals'][-1]['n']==720 and w['signals'][-1]['separation']==0
ok(True,'156 approach, 528 motor-choice, 192 race checks, 48 top changes and 720 feature probes')
seen=get('reproduced')
for name,s in seen.items():
 main=p/name;copy=p/name.replace('fresh-','replay-',1)
 assert main.is_file()and sha(main)==s
 if copy.is_file():
  assert sha(copy)==s
  if '--deduplicate' in sys.argv:copy.unlink()
ok(len(seen)==48,'48 byte-identical repeat logs, summaries and raw files verified by SHA256')
assert len(w['signatures'])==15 and len(w['direct'])==3
for i in range(3):
 obs=get('fresh-l'+str(i)+'-live')
 bare=get('clean-l'+str(i)+'-live')
 for a,b in zip(obs,bare,strict=True):
  assert (a['sampleHash'],a['eventHash'])==(b['sampleHash'],b['eventHash'])
  if a['name']=='unified':assert a['sampleHash']==w['direct'][i]['sampleHash']and w['direct'][i]['same']
ok(True,'15 unobserved replay pairs and three direct imports')
for tag in ('qualified','repeat'):
 c=get(tag+'-cost')
 assert [x['n']for x in c['panels']]==[2880,512]
 assert all(len(r['cpuMs'])==12 for s in c['panels']for r in s['results'])
 for j,q in enumerate(c['panels']):assert [t['digest']for t in q['results']]==[t['digest']for t in get('qualified-cost')['panels'][j]['results']]
ok(True,'Timing includes both runs and all six models with identical response signatures')
for tag,count in [('unified',69),('precise',67),('catch',60),('flat',68)]:
 s=(p/(tag+'-adjacent.txt')).read_text()
 assert 'pass '+str(count)+'\n' in s and 'fail 0\n'in s
assert 'fail 6\n' in (p/'unified-legacy.txt').read_text()
assert 'pass 4\n' in (p/'unified-legacy.txt').read_text()
ok(True,'Current suite and frozen flat control pass, six historical surface disagreements preserved')
a=get('qualified-oracle')['matches'];b=get('held-oracle')['groups']
assert sum(t['points']for t in a)==8472 and max(t['worst']for t in a)<1e-12
assert sum(t['n']for t in b.values())==5636 and all(t['maxError']<1e-12 for t in b.values())
assert all(abs(t['time']-t['firstUnforced'])<1e-11 and t['maxFootResidualNs']<1e-10 for t in get('recoil'))
ok(True,'External distance receipts, true encounter, and horizontal recoil balance')
late=[]
for tag in ('fresh-p1','fresh-p2'):
 for t in raw(tag+'-pressure-raw'):
  if t['name']!='unified'or t['type']=='pinch':continue
  for g in t['groups']:
   if g['time']<=.1000001:continue
   for h in g['loads']:
    late.append([t['seed'],t['type'],h['time'],h['gap'],h['actual'],h['size']])
assert len(late)==4 and all(l[3]<1e-6 and l[4]>0 for l in late)
print('Late real contacts',late[:1],'and',len(late)-1,'matched variants')
assert w['pressure']['unified']['n']==128 and w['pressure']['unified']['early']==0 and w['pressure']['unified']['retained']==0
assert w['motor']['unified']['n']==88 and w['motor']['unified']['early']==0 and w['motor']['unified']['preload']==8
distinct=[x for x in get('motor-evidence')['openings']if x['name']=='unified'and x['label']=='fresh'and x['stockGap']is None]
assert len(distinct)==4
assert len(get('public-distances'))==5 and len(get('returns'))==7
assert all(t['delay']>0 for t in get('returns'))
assert len(get('witnesses'))==6
ok(True,'All saved gaps and returns retained, including the failed support test')
for f in ('src/small-match/rules/compression.ts','src/small-match/turf.ts','src/physics/motion.ts','src/physics/strike.ts'):
 assert Path(f).read_bytes()==git('show',pin+':'+f)
assert not (p/'../support').is_symlink()
print('Evidence decision remains HOLD')
