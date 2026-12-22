"""Verify provenance, documentation and output byte integrity after all challenge results are frozen."""
from pathlib import Path
import time,datetime,json,hashlib,subprocess,re
O=Path(__file__).resolve().parent
C=O/'caller'
def run(*args):return subprocess.check_output(args)
def git(*args):return run('git',*args).decode().strip()
def sha(b):return hashlib.sha256(b).hexdigest()
def data(p):return json.loads(p.read_text())
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert git('rev-parse','HEAD')==base
assert git('diff','--name-only',base,'--','src')=='src/small-match/rules/compression.ts'
git('diff','--check');git('diff','--cached','--quiet')
assert not Path('node_modules').is_symlink()
assert git('show',base+':src/small-match/rules/contact.ts')==Path('src/small-match/rules/contact.ts').read_text().strip()
assert Path('src/small-match/rules/compression.ts').read_bytes()==(O/'trials/r9.ts').read_bytes()
assert (O/'independent.json').read_bytes()==run('python3',str(O/'independent.py'))
assert (O/'summary.json').read_bytes()==run('python3',str(O/'verify.py'))
arms=data(O/'PATCHES.json')['arms']
s=data(O/'summary.json');notes=(O/'HANDOFF.md').read_text()
for a in ['reference','solver','caller','both']:
 p=arms[a];assert p['sha256'] in notes
 if a!='reference':
  f=O/p['file']
  git('apply','--check','--cached','--whitespace=error-all',str(f))
  assert '/Users/' not in f.read_text()
  assert all(x.startswith(('src/small-match/rules/','tests/')) for x in re.findall(r'^\+\+\+ b/(.*)$',f.read_text(),re.M))
 for key,name in [('stock','Stock'),('r9','Alternate')]:
  row=s['history'][key][a]
  vals=[row['all'][x]for x in ('raw','instants','onsets','sustained','passiveRepeats100ms')]
  vals += [row['peak']['raw'],row['peak']['onsets'],row['joint'],row['support']['open']]
  text='| '+name+' | '+a.capitalize()+' | '+' | '.join(map(str,vals))+' |'
  assert text in notes,text
for seed,info in s['prefixes'].items():
 line=next(line for line in notes.splitlines()if line.startswith('| '+seed+' |'))
 assert line.endswith(' | '+' | '.join(map(str,[info['arms'],info['all']['raw'],info['peak'],info['coupled']]))+' |'),line
for name in ['baseline','combined']:
 test=(C/(name+'-driver.log')).read_text()
 assert 'fail 0\n'in test and 'skipped 0\n'in test
local_links=[]
for name in ['DEMO','HANDOFF','REPRODUCE','PHYSICS']:
 text=(O/(name+'.md')).read_text()
 assert text.isascii(),name
 for url in re.findall(r'\[[^\]]+\]\(([^)]+)\)',text):
  if url.startswith('https://'):continue
  local_links.append((name,url))
records=data(O/'feedback.json')
assert len(records)==21 and len(set(r['round'] for r in records))==21
assert all(all(r[k] for k in ['hypothesis','change','inputs','command','outcome','feedback','decision','next','utc']) for r in records)
for f in O.rglob('*.json'):data(f)
for f in [O/'run',O/'recheck',O/'check-types.sh',O/'regression.sh',C/'ordinary',C/'arm',C/'panel',C/'regression.sh',C/'demos',C/'types.sh',C/'replay']:run('bash','-n',str(f))
coord=git('ls-remote','origin','refs/heads/coordination').split()[0]
assert coord==(O/'coord.txt').read_text().splitlines()[0]
jobs=[json.loads(v)for v in (O/'cpu.jsonl').read_text().splitlines()]
now=datetime.datetime.now(datetime.timezone.utc)
start=datetime.datetime(2026,12,22,6,39,28,tzinfo=datetime.timezone.utc)
out={'outcome':'HOLD','commit':base,'branch':git('branch','--show-current'),'checkout':str(Path.cwd()),
 'timeUTC':now.isoformat(),'minutesFromStart':round((now-start).total_seconds()/60,2),'coordination':coord,
 'preSealJobs':len(jobs),'preSealReportedCPUSeconds':round(sum(r['cpu']for r in jobs),4),
 'preSealSumMaxCPUorWallSeconds':round(sum(max(r['cpu'],r['wall'])for r in jobs),4),
 'cpuCaveat':'The child meter can miss some grandchildren of shell commands. The per-job larger of wall time after admission and CPU time is a conservative estimate for the serial jobs. Packaging itself is logged separately after this snapshot.',
 'checks':['Pinned source and retained index','Cached apply including regression tests','Exact analytical and stored result regeneration',
  'All 108 frozen manifest entries','Four path, impulse and opening tables','Linked local document targets','JSON and shell syntax','No dependency link retained'],
 'regressions':s['regressions'],'frozenManifestCounts':s['manifests'],'guardFailures':s['pressure']['pressure']['both']['guard'],
 'archivedStepsMatched':576,'feedbackRounds':len(records),'originalCaller':True}
assert out['preSealSumMaxCPUorWallSeconds']<115
(O/'checks.json').write_text(json.dumps(out,indent=2)+'\n')
files=sorted(f for f in O.rglob('*')if f.is_file() and f.name not in {'cpu.jsonl','MANIFEST.sha256'})
assert all(not f.is_symlink()for f in files)
manifest=O/'MANIFEST.sha256'
manifest.write_text(''.join(sha(f.read_bytes())+'  '+str(f.relative_to(O))+'\n' for f in files))
for name,url in local_links:assert (O/url).exists(),(name,url)
for line in manifest.read_text().splitlines():
 h,path=line.split('  ',1);assert sha((O/path).read_bytes())==h
print('OK',len(files),'verified files',sum(f.stat().st_size for f in files),'bytes')
print('Manifest SHA-256',sha(manifest.read_bytes()))
print('Final review',out['minutesFromStart'],out['preSealReportedCPUSeconds'],out['preSealSumMaxCPUorWallSeconds'])
