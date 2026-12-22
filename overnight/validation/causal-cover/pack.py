"""Rebuild the combined and incremental patches without using the working index or writing git objects to the repository."""
import hashlib,json,os,subprocess,sys,tempfile
from pathlib import Path
C=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
root=Path('research/phase1/validation')
new=root/'causal-cover'
frozen=sys.argv[1]=='frozen'
assert sys.argv[1] in ('frozen','final')
prefix='frozen-' if frozen else ''
out=C/('frozen' if frozen else 'scorer')
assert not out.exists()
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_PAGER='cat')
sha=lambda b:hashlib.sha256(b).hexdigest()
source=lambda d:sorted([*d.glob('*.ts'), d/'README.md'])
names=source(root)+source(new)
assert len(names)==22 and len(source(new))==11
def git(*args,valid=(0,)):
    r=subprocess.run(['git','-c','index.threads=1','-c','core.fsmonitor=false',*args],env=env,stdout=subprocess.PIPE)
    if r.returncode not in valid: raise RuntimeError((args,r.returncode))
    return r.stdout
def object_id(*args): return git(*args).decode().strip()
assert object_id('rev-parse','HEAD')==base
objects=Path(object_id('rev-parse','--git-common-dir')).resolve()/'objects'
orig=C.parent/'validation.patch'
assert sha(orig.read_bytes())=='59df34f7665ae619c0764cd59fe2f7efc131e3ddfd4420cc555d0ad27fe5207d'
if frozen:
    for row in (C/'freeze.sha256').read_text().splitlines():
        h,name=row.split('  ')
        assert sha(Path(name).read_bytes())==h
with tempfile.TemporaryDirectory(dir=C,prefix='private-') as folder:
    files=Path(folder)
    (files/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(files/'index'),GIT_OBJECT_DIRECTORY=str(files/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    def reset():
        git('read-tree',base)
    def apply(path):
        git('apply','--cached','--check',path)
        git('apply','--cached',path)
        git('diff','--cached','--check',base)
        return object_id('write-tree')
    def save(path,contents):
        with path.open('xb') as f: f.write(contents)
    additions=[]
    for p in source(new):
        patch=git('diff','--no-index','--binary','--full-index','--no-ext-diff','--','/dev/null',p,valid=(1,))
        assert patch.startswith(('diff --git a/'+str(p)+' b/'+str(p)).encode())
        additions.append(patch)
    inc=b''.join(additions)
    full=orig.read_bytes()+inc
    assert b'/Users/' not in full and b'/private/tmp/' not in full
    (files/'inc').write_bytes(inc)
    (files/'full').write_bytes(full)
    reset()
    orig_tree=apply(orig)
    paired=apply(files/'inc')
    reset()
    combined=apply(files/'full')
    assert combined==paired
    assert sorted(object_id('diff','--cached','--name-only',base).splitlines())==sorted(map(str,names))
    git('apply','--cached','-R',files/'full')
    assert object_id('write-tree')==object_id('rev-parse',base+'^{tree}')
    clock=None
    if not frozen:
        old=apply(C/'frozen-validation.patch')
        clock=git('diff','--binary','--full-index',old,combined)
        (files/'fix').write_bytes(clock)
        assert apply(files/'fix')==combined
        save(C/'clock-correction.patch',clock)
    else: assert apply(files/'full')==combined
    git('checkout-index','--prefix='+str(out)+'/', '--',*names)
    assert all((out/p).read_bytes()==p.read_bytes() for p in names)
    save(C/(prefix+'increment.patch'),inc)
    save(C/(prefix+'validation.patch'),full)
    report=dict(base=base,originalTree=orig_tree,incrementalTree=paired,fullTree=combined,reverseToBase=True,
                roundTrip=True,restored=str(out.name),originalSHA=sha(orig.read_bytes()),fullSHA=sha(full),
                incrementSHA=sha(inc),correctionSHA=sha(clock) if clock else None,files={str(p):sha(p.read_bytes()) for p in names})
    save(C/(prefix+'pack.json'),(json.dumps(report,indent=2)+'\n').encode())
    print(json.dumps({k:v for k,v in report.items() if k!='files'}))
