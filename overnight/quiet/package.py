"""Bundle local diagnostics only. Never launch a simulation or edit a checkout."""
import difflib, json, os, resource, subprocess as sp, sys, tempfile, time
from pathlib import Path
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'source'))
from seal import BASE, B, P, OUT, GAMES, preflight, digest, sha, checked, read, load, snapshot, recorder
from replay import taps
assert sys.argv[1:] in ([],['build'])
build=bool(sys.argv[1:])
assert not build or root==OUT
start=time.monotonic()
prefix='research/phase1/quiet'
def cpu():
    return sum(r.ru_utime+r.ru_stime for r in (resource.getrusage(resource.RUSAGE_SELF),resource.getrusage(resource.RUSAGE_CHILDREN)))
def artifact(path,body):
    if build and not path.exists():
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:f.write(body)
    assert path.read_bytes()==body, str(path)
def lines(files):
    return ''.join(digest(p)+'  '+os.path.relpath(p,OUT)+'\n' for p in sorted(files)).encode()
def sources():
    v=[root/n for n in ('README.md','PROTOCOL.md','PREDICTIONS.md','verify.sh','package.py')]
    for d in ('source','recovery'):
        v.extend(p for p in (root/d).iterdir() if p.is_file() and p.suffix in ('.mjs','.py','.sh'))
    return {p.relative_to(root).as_posix():p.read_bytes() for p in sorted(v)}
def patch_for(files):
    parts=[]
    for n,raw in files.items():
        p=prefix+'/'+n
        assert raw.endswith(b'\n') and os.fsencode(Path.home()) not in raw,n
        parts.append(f'diff --git a/{p} b/{p}\nnew file mode 100644\n')
        parts.extend(difflib.unified_diff([],raw.decode('ascii').splitlines(True),fromfile='/dev/null',tofile='b/'+p))
    return ''.join(parts).encode()
def verify_patch(files,patch):
    args=['git','apply','--whitespace=error-all']
    sp.run(args+['--check','-'],input=patch,check=True)
    with tempfile.TemporaryDirectory(dir=OUT,prefix='.apply-') as tmp:
        tmp=Path(tmp)
        env={**os.environ,'GIT_CEILING_DIRECTORIES':str(tmp.parent)}
        sp.run(args+['-'],input=patch,check=True,cwd=tmp,env=env)
        src=tmp/prefix
        actual={p.relative_to(src).as_posix():p.read_bytes() for p in tmp.rglob('*') if p.is_file()}
        assert actual==files
        assert (OUT/'verified.json').is_file()
        sp.run([sys.executable,'-B',str(src/'source/bundle.py'),'verify'],check=True,timeout=10)
def main():
    preflight()
    usage=[json.loads(v) for v in (OUT/'usage.jsonl').read_text().splitlines()]
    total=sum(r['cpu'] for r in usage)
    assert total<160 and all(r['wall']<65 for r in usage if r['match'])
    assert len(read(OUT/'feedback.json'))>=4
    with snapshot() as w:assert taps(w)==(OUT/'observer.diff').read_text()
    initial=[B/'Joint.patch']+[P/n for n in ('joint-freeze.json','match-check.mjs','one-value.mjs','value.py',
      'factors.mjs','factors.py','factor-score.py','cross-score.py','value-score.py','retention.py','territory.py')]
    inputs=initial+[P/'values-confirm.json',P/'territory-3.json',B/'slot.py']
    for key in GAMES:
        g=load(key)
        assert sha(recorder(g['arm']).encode())==g['passed']['source']
        inputs.extend([g['d']/n for n in [*g['passed']['hashes'],'passed.json']])
    for p in initial:artifact(OUT/'producer'/p.relative_to(B),p.read_bytes())
    artifact(OUT/'INPUTS.sha256',lines(inputs))
    files=sources()
    patch=patch_for(files)
    verify_patch(files,patch)
    artifact(OUT/'quiet.patch',patch)
    report=dict(base=BASE,patch=sha(patch),files=list(files),root=prefix,gitApplyCheck=True,appliedBytesEqual=True,
      verifiedFromAppliedSource=True,verifiedInputs=len(inputs),priorCpu=round(total,6),simulation=False)
    artifact(OUT/'package-check.json',(json.dumps(report,indent=1)+'\n').encode())
    # Do not include the digest file itself or any later reproduction directories.
    candidates=[x for x in OUT.rglob('*') if x.is_file() and x.name not in ('.DS_Store','SHA256SUMS')
        and (x.parent==OUT or x.relative_to(OUT).parts[0] in ('source','recovery','producer'))]
    artifact(OUT/'SHA256SUMS',lines(candidates))
    for name in ['SHA256SUMS','INPUTS.sha256']:
        for line in (OUT/name).read_text().splitlines():
            value,relative=line.split('  ',1)
            assert not os.path.isabs(relative)
            checked(OUT/relative,value)
    elapsed=cpu()
    assert total+elapsed<170
    print('Checked',len(files),'research files,',len(inputs),'relative inputs,',len(candidates),'local files. Patch',sha(patch))
    print('Prior jobs',round(total,4),'CPU s. This check',round(elapsed,4),'CPU s,',round(time.monotonic()-start,3),'wall s.')
if __name__=='__main__':main()
