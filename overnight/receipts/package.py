"""Build and run tests on exact archived source inputs with temporary outputs."""
import hashlib, json, os, re, subprocess, sys, tempfile, time
from pathlib import Path
D=Path(__file__).resolve().parent
P=D.parent
head='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
R=Path.cwd()
def sh(*cmd,at=R): return subprocess.check_output(cmd,cwd=at)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def archive(t):
    # git archive has no source checkout, index, git metadata or untracked files.
    with subprocess.Popen(['git','archive','--format=tar',head],stdout=subprocess.PIPE) as arc:
        subprocess.run(['tar','-x','-f','-','-C',t],stdin=arc.stdout,check=True)
    assert arc.returncode==0 and not (t/'.git').exists() and not (t/'node_modules').exists()
    packages=t/'node_modules'
    packages.mkdir()
    for f in (R/'node_modules').iterdir():
        if f.name=='.bin' or not f.name.startswith('.'):
            (packages/f.name).symlink_to(f,target_is_directory=f.is_dir())
def disk(t):
    # Count only real, regular files in the temporary directory itself.
    return sum(p.stat().st_size for p in t.rglob('*') if not p.is_symlink() and p.is_file())
def snap(t):
    return {str(f.relative_to(t)):sha(f) for f in t.rglob('*') if f.is_file() and not f.is_symlink()
      and f.relative_to(t).parts[0] not in ('node_modules','dist','.npm','.tmp')}
def digest(state):
    return hashlib.sha256(json.dumps(state,sort_keys=True).encode()).hexdigest()
def act(label,mode,job):
    for q in [label,mode,job]:
        assert re.fullmatch('[a-z0-9-]+',q)
    assert mode in ('test','build')
    assert sh('git','rev-parse','HEAD').decode().strip()==head
    assert not sh('git','diff','--name-only','HEAD')
    assert 'MOVEMENT_CLOUD' not in os.environ
    spec=D/f'full-{label}.json'
    inputs=json.loads(spec.read_bytes())
    assert inputs['base']==head
    result={'label':label,'mode':mode,'job':job,'inputs':inputs,'spec':sha(spec),
        'node':sh('node','-v').decode().strip(),'npm':sh('npm','-v').decode().strip()}
    assert int(result['node'].split('.')[0].lstrip('v'))>=24
    dest=D/f'package-{job}'
    dest.mkdir()
    with tempfile.TemporaryDirectory(prefix='wEO9Cj-'+job+'-') as tmp:
        t=Path(tmp)
        archive(t)
        allpatches=[]
        for h in inputs['changes']:
            q=P/h['path']
            assert P in q.resolve().parents and q.suffix=='.patch' and sha(q)==h['sha256']
            assert not any(x in q.read_bytes() for x in [b'new file mode 120000',b'GIT binary patch',b'node_modules/',b'.entire/'])
            sh('git','apply','--check','--whitespace=error-all',q,at=t)
            sh('git','apply','--whitespace=error-all',q,at=t)
            allpatches.append(q)
        assert (R/'package-lock.json').read_bytes()==(t/'package-lock.json').read_bytes()
        assert (R/'package.json').read_bytes()==(t/'package.json').read_bytes()
        before=snap(t)
        result['sources']=digest(before)
        result['sourceFiles']=len(before)
        env=dict(os.environ,npm_config_cache=str(t/'.npm'),npm_config_offline='true',
             RAYON_NUM_THREADS='1',GOMAXPROCS='1',NO_COLOR='1',
             npm_config_update_notifier='false',TMPDIR=str(t/'.tmp'),UV_THREADPOOL_SIZE='1')
        Path(env['TMPDIR']).mkdir()
        result['packages']={}
        lock=json.loads((t/'package-lock.json').read_bytes())['packages']
        pkg=json.loads((t/'package.json').read_bytes())
        for mod in [*pkg['dependencies'],*pkg['devDependencies']]:
            fname='node_modules/'+mod
            v=json.loads((t/fname/'package.json').read_bytes())['version']
            result['packages'][mod]=dict(version=v,locked=lock[fname]['version'])
        assert pkg['scripts']['test']=='node --test tests/*.test.ts'
        assert pkg['scripts']['build']=='tsc --noEmit && vite build'
        suite=sorted(str(f.relative_to(t)) for f in (t/'tests').glob('*.test.ts'))
        assert len(suite)>=35
        cmd=['node','--test','--test-concurrency=1','--test-reporter=tap',*suite] if mode=='test' else ['npm','run','build']
        result['command']=cmd
        run=time.monotonic()
        with (dest/'result.log').open('xb') as log:
            rc=subprocess.run(cmd,cwd=t,stdout=log,stderr=subprocess.STDOUT,env=env,timeout=55).returncode
        result.update(code=rc,seconds=time.monotonic()-run,logHash=sha(dest/'result.log'))
        output=(dest/'result.log').read_text(errors='replace')
        if mode=='test':
            summary={m[1]:int(m[2]) for m in re.finditer(r'(?m)^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$',output)}
            result['tests']=summary
            result['ok']=rc==0 and summary.get('tests',-1)==summary.get('pass') and all(summary.get(k)==0 for k in ['cancelled','fail','skipped','todo'])
            print(summary)
        else:
            result['pages']=sorted(q.name for q in (t/'dist').glob('*.html'))
            result['ok']=rc==0 and set(result['pages'])=={k+'.html' for k in 'index eleven body movement mujoco ball learn watch timing results'.split()}
            result['dist']=digest(snap(t/'dist'))
            result['warnings']=[s for s in output.splitlines() if re.search(r'warn|deprecat|larger than|large chunks|ERROR',s,re.I)][:8]
            print('Build:',rc,result['pages'])
        result['sourceIntact']=before==snap(t)
        for q in reversed(allpatches):
            sh('git','apply','--check','-R',q,at=t)
            if len(allpatches)>1:sh('git','apply','-R',q,at=t)
        result['removedRegularBytes']=disk(t)
    assert not t.exists()
    result['temporaryRemoved']=True
    with (dest/'proof.json').open('x') as file:json.dump(result,file,indent=1);file.write('\n')
    print(job,result['sources'][:10],result['logHash'][:10],result['seconds'],result['removedRegularBytes'],'logical bytes removed')
    if not result['ok'] or not result['sourceIntact']:
        print(output[-680:]);raise SystemExit(1)
if __name__=='__main__':act(*sys.argv[1:])
