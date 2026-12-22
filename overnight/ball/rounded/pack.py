"""Create self-contained binary-safe patches, apply against file fixtures, byte-compare and test."""
from pathlib import Path
import subprocess,tempfile,shutil,os,re,hashlib,json
pin='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
root=Path.cwd();p=Path(__file__).parent
def git(*args,cwd=root):
    return subprocess.run(['git',*args],cwd=cwd,capture_output=True,check=True).stdout
def put(path,b):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(b)
def sha(b):return hashlib.sha256(b).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==pin and not git('diff','--cached','--name-only')
contact='src/small-match/rules/contact.ts';ankle='src/small-match/ankle.ts'
guarded=['src/small-match/rules/compression.ts','src/small-match/turf.ts','src/physics/motion.ts','src/physics/strike.ts','src/small-match/rules/frame.ts','src/small-match/engine.ts']
assert not git('diff',pin,'--',*guarded)
one='tests/finite-boot.test.ts';two='tests/passive-catch.test.ts'
manifest=[]
for model,filename,tests in [('unified','ball.patch',[one,two]),('precise','geometry-only.patch',[one]),('catch','passive-catch.patch',[two])]:
    with tempfile.TemporaryDirectory(dir=p) as tmp:
        td=Path(tmp)
        old,new,check=[td/f for f in ('old','new','verify')]
        expected={}
        for name in (contact,ankle):
            before=git('show',pin+':'+name)
            after=(p/'versions'/model/Path(name).name).read_bytes()
            assert before==(p/'versions/stock'/Path(name).name).read_bytes()
            put(old/name,before);put(new/name,after)
            if after!=before:expected[name]=sha(after)
        for test in tests:
            b=(p/'cases'/test).read_bytes()
            put(new/test,b);expected[test]=sha(b)
        proc=subprocess.run(['git','diff','--no-index','--no-renames','--binary','--','old','new'],cwd=td,stdout=subprocess.PIPE)
        assert proc.returncode==1
        patch=re.sub(rb'([ab])/(old|new)/',rb'\1/',proc.stdout)
        file=p/filename
        if file.exists():assert file.read_bytes()==patch
        else:put(file,patch)
        assert not any(s in patch for s in [b'/Users/',b'/private/tmp/',b'.entire/',b'node_modules/',b'new file mode 120000',b'GIT binary patch'])
        names=[r.split('\t')[-1]for r in git('apply','--numstat',str(file)).decode().splitlines()]
        assert set(names)==set(expected)
        git('apply','--cached','--check','--whitespace=error-all',str(file))
        shutil.copytree(old,check)
        git('apply','--no-index','--check','--whitespace=error-all',str(file),cwd=check)
        git('apply','--no-index','--whitespace=error-all',str(file),cwd=check)
        for f in [contact,ankle]+tests:assert(check/f).read_bytes()==(new/f).read_bytes()
        git('apply','--no-index','-R','--check',str(file),cwd=check)
        assert len(list(check.rglob('*.ts')))==2+len(tests)
        applied=td/'applied'
        (applied/'tests').mkdir(parents=True)
        (applied/'src').symlink_to(root/'src',target_is_directory=True)
        for test in tests:put(applied/test,(check/test).read_bytes())
        with (p/(model+'-applied-tests.txt')).open('w') as log:
            subprocess.run(['node','--single-threaded','--import',str(p/'use.mjs'),'--test','--test-concurrency=1',*[str(applied/f) for f in tests]],env=dict(os.environ,MODEL=model,NO_COLOR='1'),check=True,stdout=log)
        manifest.append(dict(model=model,patch=filename,base=pin,sha256=sha(patch),bytes=len(patch),files=expected))
        print(model,filename,sha(patch),len(patch),'bytes, base index, apply, reverse, paths, restored bytes and tests passed')
        print(git('apply','--stat',str(file)).decode().strip())
(p/'patches.json').write_text(json.dumps(manifest,indent=2)+'\n')
assert not git('diff','--cached','--name-only')
