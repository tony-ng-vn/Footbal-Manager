"""Use the reviewed checkout, two scratch patches and stock Node. No research imports."""
from pathlib import Path
import json,sys,hashlib,os,tempfile,subprocess
here=Path.cwd()
o=Path(__file__).resolve().parent
f=json.loads((o/'FREEZE.json').read_text())
def git(*args):return subprocess.check_output(['git',*map(str,args)])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==f['base']
assert not git('diff','--name-only',f['base'],'--','src','tests')
root=Path('artifacts/phase1/persistent')
assert git('check-ignore',str(root/'test-local'))
assert root.resolve()==here/root
root.mkdir(parents=True,exist_ok=True)
env=dict(os.environ)
for k in ('ARM','C','P','O','R','NODE_OPTIONS'):env.pop(k,None)
node=['node','--single-threaded','--preserve-symlinks']
for key in ('solver','full'):
    patch=o/(key+'.patch')
    assert sha(patch)==f[key]['sha256']
    git('apply','--check','--cached','--whitespace=error-all',patch)
    with tempfile.TemporaryDirectory(dir=root,prefix='local-check-') as td:
        d=Path(td).resolve().relative_to(here)
        expected=f[key]['files']
        for p in expected:
            if Path(p).exists():
                (d/p).parent.mkdir(parents=True,exist_ok=True)
                (d/p).write_bytes(git('show',f['base']+':'+p))
        git('apply','--no-index','--whitespace=error-all','--directory='+str(d),patch)
        assert {p:sha(d/p) for p in expected}==expected
        # Only changed modules and tests are materialized. Sibling imports
        # refer back to this checkout and are never written by these tests.
        (d/'package.json').symlink_to(here/'package.json')
        for rel in ('src','src/small-match','src/small-match/rules'):
            for p in (here/rel).iterdir():
                target=d/rel/p.name
                if not target.exists():target.symlink_to(p,target_is_directory=p.is_dir())
        tests=sorted(x for x in expected if x.startswith('tests/'))
        print(key,sha(patch),len(tests),'test files',flush=True)
        subprocess.run([*node,'--test','--test-concurrency=1',*tests],cwd=d,env=env,check=True)
        if key=='full':subprocess.run([*node,str(o/'bearing-repro.mjs')],cwd=d,env=env,check=True)
