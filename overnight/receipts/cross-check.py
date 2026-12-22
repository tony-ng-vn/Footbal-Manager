"""Run exactly one historical match at a specified source manifest from the review root.
Usage: python3 -B match-check.py manifest_name seed [repeat] (inside the shared limiter).
"""
from pathlib import Path
import hashlib,json,gzip,subprocess as sp,tempfile,time,os,sys,shutil,re,resource,zipfile
E=Path(__file__).resolve().parent;P=E.parent
BASE='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
def sha(data):return hashlib.sha256(data).hexdigest()
def raw(f):return json.loads(f.read_bytes())
def main():
    mode=sys.argv[1];assert mode in ('swap','flip')
    variant='joint-'+mode;seed=int(sys.argv[2]);suffix=sys.argv[3] if len(sys.argv)>3 else ''
    assert seed in {83167,2201,2202,2203,2204,2205} and re.fullmatch(r'[a-z0-9-]+',variant)
    assert suffix in ('','repeat')
    assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip()==BASE
    assert sp.check_output(['git','diff','--name-only','HEAD'])==b''
    version=sp.check_output(['node','-v'],text=True).strip()
    assert version.startswith('v24.'),version
    name=E/'full-slim.json'
    manifest=raw(name)
    assert manifest["base"]==BASE
    work=E/'full'/variant
    target=work/(str(seed)+('-'+suffix if suffix else ''))
    if suffix:
        prev=work/str(seed)
        assert (prev/'passed.json').is_file()
    assert not target.exists(),target
    sources={}
    for item in manifest['changes']:
        path=P/item['path']
        assert path.resolve().is_relative_to(P.resolve()) and not path.is_symlink()
        assert sha(path.read_bytes())==item['sha256']
        sources[path]=item['sha256']
    if sources:assert raw(E/'full/reference/83167/passed.json')['reference']
    target.mkdir(parents=True,exist_ok=False)
    rec=dict(variant=variant,mode=mode,version=version,seed=seed,base=BASE,manifest=sha(name.read_bytes()),
             probe=sha((E/'match-check.mjs').read_bytes()),wrapper=sha(Path(__file__).read_bytes()),
             start=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()))
    (target/'manifest.json').write_text(json.dumps(rec,indent=2)+'\n')
    t0=time.monotonic()
    with tempfile.TemporaryDirectory(prefix='fm-verified-full-') as tmp:
        wd=Path(tmp).resolve()
        assert Path.cwd() not in wd.parents
        env={**os.environ,'GIT_CEILING_DIRECTORIES':str(wd.parent)}
        with tempfile.TemporaryFile(dir=wd) as archive:
            sp.run(['git','archive',BASE],stdout=archive,check=True)
            archive.seek(0)
            sp.run(['tar','-xf','-'],cwd=wd,stdin=archive,check=True)
        for path in sources:
            sp.run(['git','apply','--check','--whitespace=error-all',str(path)],cwd=wd,check=True,env=env)
            sp.run(['git','apply','--whitespace=error-all',str(path)],cwd=wd,check=True,env=env)
        module=wd/'match-check.mjs'
        assert not module.exists()
        shutil.copyfile(E/'match-check.mjs',module)
        with (target/'command.log').open('x') as log:
            sp.run(['node','match-check.mjs',str(seed),mode],cwd=wd,env=env,stdout=log,stderr=sp.STDOUT,timeout=73,check=True)
        for file in ['events.json.gz','paths.json.gz','summary.json','extra.json','changes.json']:
            shutil.move(wd/file,target/file)
    info=raw(target/'summary.json'); extra=raw(target/'extra.json')
    ev=gzip.decompress((target/'events.json.gz').read_bytes())
    path=gzip.decompress((target/'paths.json.gz').read_bytes())
    assert sha(ev)==info['eventHash'] and sha((target/'changes.json').read_bytes())==info['coachHash']
    assert info['mode']==mode and info['samples']==len(json.loads(path))
    comparison={}
    with zipfile.ZipFile(P.parent/'Football-audit-fa0d8af/raw.zip') as z:
        def item(name):return z.read('runs/'+str(seed)+'-'+mode+'-'+name+'.json')
        ref=json.loads(item('summary'))
        comparison['eventHash']=ref['eventHash']==info['eventHash']
        comparison['paths']=item('paths')==path
        comparison['summaryDifferences']=[k for k in set(ref)|set(info) if k!='elapsed' and ref.get(k)!=info.get(k)]
        a=json.loads(item('events'));b=json.loads(ev)
        j=next((i for i,(x,y) in enumerate(zip(a,b)) if x!=y),min(len(a),len(b)))
        if j<max(len(a),len(b)):comparison.update(firstEvent=j,before=a[j:j+1],after=b[j:j+1])
        if not sources:
            assert item('events')==ev and comparison['paths'] and not comparison['summaryDifferences'],comparison
    print(variant,seed,'score',info['score'],'events',info['events'],'100ms',info['run'][0],'elapsed',round(info['elapsed'],2),'ref',comparison['eventHash'],'frame',extra['frameHash'][:12])
    if suffix:
        for k in ('eventHash','coachHash','finalHash'):
            assert info[k]==raw(prev/'summary.json')[k]
        assert rec['manifest']==raw(prev/'manifest.json')['manifest']
        assert rec['probe']==raw(prev/'manifest.json')['probe']
        assert extra['frameHash']==raw(prev/'extra.json')['frameHash']
        assert path==gzip.decompress((prev/'paths.json.gz').read_bytes())
        assert ev==gzip.decompress((prev/'events.json.gz').read_bytes())
        comparison['repeat']=True
    usage=resource.getrusage(resource.RUSAGE_CHILDREN)
    results=dict(comparison=comparison,frameHash=extra['frameHash'],reference=not sources,
        seconds=time.monotonic()-t0,child_cpu=usage.ru_utime+usage.ru_stime,
        path_sha256=sha(path),event_sha256=sha(ev))
    (target/'passed.json').write_text(json.dumps(results,indent=2)+'\n')
if __name__=='__main__':main()
