"""Final bounded CPU-only job under agent-process and the shared slot.
Use the already exported bytes. Do not touch any other project or start Chrome.
"""
import hashlib,json,os,re,resource,signal,subprocess as sp,sys,time
from pathlib import Path
out=Path(__file__).resolve().parent
checks=out/'checks'
lab=Path('research/phase1/choice')
manifest=out/'SHA256SUMS'
ledger=out/'cpu.jsonl'
def rows():
    return [json.loads(line) for line in ledger.read_text().splitlines()]
def get(name):
    return json.loads((checks/(name+'.json')).read_bytes())
def put(path,value):
    with path.open('x') as f:
        print(json.dumps(value,indent=2),file=f)
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def run(*args,cwd=None):
    return sp.check_output(list(map(str,args)),cwd=cwd,timeout=6)
def stop(*ignored):
    raise SystemExit(124)
def final_checks():
    assert not os.path.lexists('node_modules')
    assert run('git','rev-parse','HEAD').decode().strip()==get('patch-check')['base']
    assert not run('git','diff','--cached','--name-only')
    run('git','diff','--check')
    assert (lab/'README.md').read_bytes()==(out/'REBUILD.md').read_bytes()
    run('shasum','-a','256','--quiet','-c',out/'inputs.sha256')
    assert sha(out.parent/'manager/evidence.json')=='ba8cbcf815092e6d5ca5dc5423e54a49832aa415be76b744fda3498d3b2f8c39'
    assert sha(out.parent/'NOTICE.txt')=='bb0ad1367cccc454532d62598a6f22412e4f18df1f9db854fa3413ff6395121e'
    assert not (out/'See the decision.html').is_symlink()
    assert [f.name for f in out.rglob('*.html')]==['See the decision.html']
    assert not list(out.rglob('*.tmp')) and not list(out.rglob('*.gz'))
    for path in out.rglob('*.json'):
        json.loads(path.read_bytes())
    feedback=json.loads((out/'feedback.json').read_bytes())
    assert [f['round'] for f in feedback]==list(range(1,18))
    assert all(set(['hypothesis','change','command','inputs','measured','feedback','decision','next'])<=set(f) for f in feedback)
    assert all((out/title).read_bytes().isascii() for title in ['HANDOFF.md','REBUILD.md','feedback.json'])
    links=re.findall(r'\]\(([^)]+)\)',(out/'HANDOFF.md').read_text())
    for link in links:
        if link not in ['SHA256SUMS','budget.json']:
            assert (out/link.strip('<>')).is_file(),link
    assert len(links)>30
    assert get('all-players')['boneMatrices']==349448
    assert sum(s['shoes'] for s in get('all-players')['results'])==63536
    assert [s['over5mm'] for s in get('detail')['summaries']]==[0,0,8,0,0,8]
    assert all(s['over5mmNamed']==0 for s in get('detail')['summaries'])
    for key in ['bounds-final','bounds-control','bounds-away']:
        assert not get(key)['errors']
    assert sum(get(key)['count'] for key in ['bounds-final','bounds-control','bounds-away'])==198450
    assert get('metal')['closed'] and len(get('metal')['stills'])==11
    assert get('integrity')['bonesCompared']==57112 and get('integrity')['matchedRaw']==6
    assert 'pass 39' in (checks/'targeted.tap').read_text()
    assert 'fail 0' in (checks/'targeted.tap').read_text()
    assert (checks/'types.log').stat().st_size==0
    assert run('node','--single-threaded',out/'verify-package.mjs')==(checks/'delivery.json').read_bytes()
    exported=json.loads(run(sys.executable,'-B',out/'export.py'))
    assert exported['tree']==get('patch-check')['tree']
    assert not os.path.lexists('node_modules')
    print('Checked',len(links),'handoff links, both private patch routes, inputs and the saved package.')
    remote=run('git','ls-remote','--exit-code','origin','refs/heads/coordination')
    with (checks/'coordination.txt').open('ab') as f:
        f.write(remote)
    print('Coordination',remote.decode().strip())
    assert remote.decode().split()[0]=='38e33b92d94c68ce96c3c90715a6892daf056bcf'
    (checks/'scope.log').write_bytes(run('git','status','--short','--branch'))
    assert not run('git','diff','--cached','--name-only')

assert not manifest.exists() and not (out/'budget.json').exists()
os.environ.update(GIT_OPTIONAL_LOCKS='0',GIT_TERMINAL_PROMPT='0',GIT_HTTP_LOW_SPEED_LIMIT='100',
                  GIT_HTTP_LOW_SPEED_TIME='4',UV_THREADPOOL_SIZE='1',NODE_OPTIONS='--v8-pool-size=1')
os.environ['PATH']=str(Path.home()/'.nvm/versions/node/v24.13.0/bin')+':'+os.environ['PATH']
available=108-sum(r['charge'] for r in rows())
assert available>3
signal.signal(signal.SIGALRM,stop)
signal.alarm(min(14,int(available)-1))
started=time.monotonic()
status=1
try:
    final_checks()
    status=0
finally:
    stats=resource.getrusage(resource.RUSAGE_CHILDREN)
    used=stats.ru_utime+stats.ru_stime+time.process_time()
    wall=time.monotonic()-started
    entry=dict(job='seal',utc=time.strftime('%H:%M:%S',time.gmtime()),status=status,
               wall=round(wall,4),cpu=round(used,4),charge=round(max(wall,used)+1,4))
    with ledger.open('a') as f:
        print(json.dumps(entry),file=f)
jobs=rows()
metal=[r for r in jobs if r['job']=='metal']
charge=round(sum(r['charge'] for r in jobs),4)
assert charge<=110 and len(metal)==1 and metal[0]['wall']<30
longest=max((r for r in jobs if r['job']!='metal'),key=lambda r:r['wall'])
assert longest['wall']<27
budget=dict(date='2026-12-22 UTC',firstFinished=jobs[0]['utc'],lastFinished=entry['utc'],
            jobs=len(jobs),nonzeroJobs=[r['job'] for r in jobs if r['status']],
            longestNonMetalWall=longest['wall'],hardware=metal[0],chargedSeconds=charge,
            totalAllowance=110,afterAdmissionOnly=True,
            accounting='Larger of admitted wall time and observed process CPU plus 0.2 s per job. The final job reserves 1 s for checksums. Hardware is charged at least 30 s. Child CPU accounting alone can omit descendants. Queue time is separate. This is conservative accounting, not a hardware CPU counter.')
put(out/'budget.json',budget)
files=sorted(p for p in out.rglob('*') if p.is_file())
assert all(not p.is_symlink() for p in files)
with manifest.open('x') as f:
    for p in files:
        print(sha(p)+'  '+p.relative_to(out).as_posix(),file=f)
run('shasum','-a','256','--quiet','-c','SHA256SUMS',cwd=out)
signal.alarm(0)
print(json.dumps(budget,indent=2))
print('Verified',len(files),'entries. SHA256SUMS SHA-256',sha(manifest))
print('Full seal wall time',round(time.monotonic()-started,4))
