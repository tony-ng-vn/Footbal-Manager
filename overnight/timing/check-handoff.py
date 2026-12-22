"""Cross-check the human-facing tables and package index against the original result rows."""
import csv,json,re,datetime,hashlib,os,subprocess
from pathlib import Path
from summary_counts import read,totals
out=Path(__file__).parent
lab=Path('research/phase1/timing')
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
get=lambda file:json.loads((out/file).read_text())
groups=['controls','validation','final','broad']
names=['Controls','Validation','Final','Broader']
arms=['stride','fixed','chosen']
links=0
for file in [out/name for name in ['PLAN.md','selection.md','HANDOFF.md','MEASUREMENTS.md','TRACES.md','CORRECTIONS.md','audit-plan.md']]+[lab/'README.md']:
 txt=file.read_text('ascii')
 for target in re.findall(r'\]\(([^)]+)\)',txt):
  if target.startswith('https:'):continue
  if target!='RESULT.json' or '--save' not in __import__('sys').argv:
   assert (file.parent/target).exists(),(file,target)
  links+=1
feedback=get('feedback.json')
assert [a['round'] for a in feedback[:5]]==[0,1,2,3,4]
assert all(set(a)==set(feedback[0]) and all(a[k] for k in a if k!='round') for a in feedback)
assert get('gate.json')['pass'] and get('freeze.json')['chosen']==4
assert len(list(csv.DictReader((out/'all-exits.csv').open())))==1332
assert len(list(csv.DictReader((out/'controls.csv').open())))==60
def tables(name):
 t=(out/name).read_text()
 blocks=re.findall(r'(?:^\|.*\|\n)+',t,re.MULTILINE)
 return [[[c.strip() for c in line.strip('|').split('|')] for line in block.splitlines()[2:]] for block in blocks]
score,paired,exits,hits,kin,latency=tables('MEASUREMENTS.md')
selection,independent=tables('HANDOFF.md')
def check(row,values,n=0):
 actual=list(map(int,row[n:]))
 assert actual==values,(row,values)
def pair(k):return str(k['gains'])+' / '+str(k['losses'])
table={}
for i,g in enumerate(groups):
 a=read(g); s=totals(g);d=get('diagnostics.json')[g]
 assert s['exact']==len(a)*3
 assert s['digest'] in (out/('repeat-'+g+'.txt')).read_text()
 assert len(a)==s['draws']*2
 for j,arm in enumerate(arms):
  t=s[arm];r=d[arm]
  p=score[3*i+j];q=hits[3*i+j]
  assert p[:2]==q[:2]==[names[i],arm.title()]
  check(p,[t['go'],t['decline'],t['exits'].get('refused',0),t['launched'],t['raw'],t['driven'],t['credit'],t['sustained'],t['activationsFailed']],2)
  check(q,[t['noContact'],t['launchedMiss'],t['strideTouches'],r['missingAnchorLaunched'],r['materialFailedLaunched'],t['opposite'],t['heel'],t['offTime'],t['repeated'],t['impulses']],2)
  assert t['credit']==sum(x[arm]['credit'] for x in a)
  assert t['go']+t['decline']==len(a)
  assert sum(t['outcomes'].values())==len(a)
  assert t['go']==t['launched']+t['exits'].get('refused',0)
  assert t['credit']+t['activationsFailed']==t['go']
  assert t['credit']<=t['driven']<=t['raw']
 f,c=s['fixed'],s['chosen']
 assert paired[i]==[names[i],pair(s['vsFixed']),f"{s['vsFixed']['net']:+d}",pair(s['vsStrideRaw']),f"{s['vsStrideRaw']['net']:+d}",f"{c['paired']} vs {f['paired']} of {s['draws']}",pair(s['vsFixedPairs'])]
 assert independent[i][1:]==[str(s['stride']['raw']),str(f['credit']),f"{c['credit']} of {len(a)}",pair(s['vsFixed']),f"{c['go']} / {c['decline']}",f"{f['activationsFailed']} / {c['activationsFailed']}",f"{f['launchedUnsupported']} / {c['launchedUnsupported']}"]
 check(exits[i],[d['choiceHistogram']['wait'],c['go'],*[c['reasons'].get(x,0) for x in ['off line','too late','not approaching','lost track','window closed']],c['decline']],1)
 table[g]=dict(draws=s['draws'],sideAttempts=len(a),fixed=f['credit'],chosen=c['credit'],fixedPairs=f['paired'],chosenPairs=c['paired'],gainedPairs=s['vsFixedPairs']['gains'],lostPairs=s['vsFixedPairs']['losses'],fixedSustained=f['sustained'],chosenSustained=c['sustained'],exact=s['exact'])
for i in range(1,5):
 s,t=[get(f'round{i}/{k}.json') for k in ['dev','stress']]
 assert selection[i][2:]==[str(s['chosen']['credit']),str(t['chosen']['credit']),pair(s['vsFixed']),pair(t['vsFixed'])]
for i,(g,n) in enumerate([('final',128),('broad',192)]):
 d=get('latency-'+g+'.json')
 for j,k in enumerate(['clear','delay2','delay4','delay6','earlyBlank']):
  v=d['table'][k]
  assert latency[j][1+2*i]==f"{v['credit']} / {n}" and latency[j][2+2*i]==pair(v)
for j,(g,arm) in enumerate([('final','fixed'),('final','chosen'),('broad','fixed'),('broad','chosen')]):
 a=totals(g)[arm]['creditedStats']
 fields=['rootMps','approachMps','bootMps','outgoingMps','phaseSlipMs',None,'forecastGapMm','plantMs','drift50Mm','fullToeMm','fullHeelMm','travelM','maxExitBrake']
 for i,field in enumerate(fields):
  if field is None or not a[field]['n']:continue
  entry=kin[i][j+1]
  for z,word in zip(entry.replace(' to ',' / ').split(' / '),['min' if i==4 else 'median','max']):
   assert abs(float(z)-a[field][word])<.501*10**(-len(z.split('.')[-1]))+1e-6,(entry,field,a[field])
 h=get('diagnostics.json')[g][arm]
 assert kin[-2][j+1]==str(h['returnAfter800'])
 assert kin[-1][j+1]==str(h['supportedUnshiftedBackIn800'])
for p in ['timing.patch','timing-increment.patch']:
 assert digest(out/p) in (out/'patch-recheck.txt').read_text()
assert 'pass 43' in (out/'tests.txt').read_text()
assert (out/'controller-types.txt').read_text().strip().endswith('exit 0')
assert get('support-loss.json')['losses']==15
jobs=[json.loads(x) for x in (out/'compute.jsonl').read_text().splitlines()]
elapsed=sum(r['wall'] for r in jobs);cpu=sum(r['user']+r['sys'] for r in jobs);charge=sum(r['charge'] for r in jobs)
assert max(r['wall'] for r in jobs)<40 and charge<140
print(links,'local links,',len(feedback),'feedback entries, main tables and',sum(r['exact'] for r in table.values()),'recorded arm results checked')
print('Before this check',len(jobs),'commands, payload CPU',round(cpu,3),'payload wall',round(elapsed,3),'charged',round(charge,3),'peak wall',max(r['wall'] for r in jobs))
print('exit codes other than 0',[(r['utc'],r['exit']) for r in jobs if r['exit']])
if '--save' in __import__('sys').argv:
 files=['timing.patch','timing-increment.patch','freeze.json','gate.json','feedback.json','HANDOFF.md','TRACES.md','MEASUREMENTS.md','all-exits.csv','controls.csv','diagnostics.json','support-loss.json','latency-final.json','latency-broad.json']
 files.extend(str(p.relative_to(out)) for p in sorted((out/'frozen').glob('*')))
 data=dict(study='timing',head=get('freeze.json')['base'],decision=get('gate.json')['decision'],frozen=get('freeze.json')['created'],checked=datetime.datetime.now(datetime.timezone.utc).isoformat(),groups=table,
   unit='One seed, two mirrored sides. A pair needs both credited.',sha256={n:digest(out/n) for n in files})
 (out/'RESULT.json').write_text(json.dumps(data,indent=2)+'\n')
receipt=get('RESULT.json')
assert all(digest(out/n)==sha for n,sha in receipt['sha256'].items())
assert receipt['groups']==table
print(len(receipt['sha256']),'saved artifact digests match.')
