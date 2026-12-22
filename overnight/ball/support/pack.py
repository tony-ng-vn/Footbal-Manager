# Produce independent binary-safe diffs from two file fixtures, never a checkout.
import hashlib, pathlib, subprocess, tempfile, shutil, os, re
from pathlib import Path
pin='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
root=Path.cwd()
p=Path(__file__).parent
def git(*args,where=root):
    return subprocess.run(['git',*args],cwd=where,check=True,stdout=subprocess.PIPE).stdout
def put(path,b):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(b)
def sha(b):return hashlib.sha256(b).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==pin
assert git('diff','--cached','--name-only')==b''
assert not git('diff',pin,'--','src/small-match/rules/compression.ts')
contact='src/small-match/rules/contact.ts'
ankle='src/small-match/ankle.ts'
test='tests/boot-contact.test.ts'
for model,filename,testfile in [('chosen','ball.patch',p/'chosen/boot-contact.test.ts'),('minimal','height-only.patch',p/'test-sources/minimal.test.ts')]:
    with tempfile.TemporaryDirectory(dir=p) as tmp:
        td=Path(tmp)
        old,new,check=[td/f for f in ('old','new','verify')]
        for name in (contact,ankle):
            before=git('show',pin+':'+name)
            after=(p/'versions'/model/Path(name).name).read_bytes()
            assert before==(p/'versions/stock'/Path(name).name).read_bytes()
            put(old/name,before)
            put(new/name,after)
        put(new/test,testfile.read_bytes())
        proc=subprocess.run(['git','diff','--no-index','--no-renames','--binary','--','old','new'],cwd=td,stdout=subprocess.PIPE)
        assert proc.returncode==1
        patch=re.sub(rb'([ab])/(old|new)/',rb'\1/',proc.stdout)
        file=p/filename
        if file.exists():assert file.read_bytes()==patch
        else:put(file,patch)
        assert b'/Users/' not in patch and b'compression.ts b/' not in patch and b'.entire/' not in patch
        git('apply','--cached','--check','--whitespace=error-all',str(file))
        shutil.copytree(old,check)
        git('apply','--no-index','--check','--whitespace=error-all',str(file),where=check)
        git('apply','--no-index','--whitespace=error-all',str(file),where=check)
        for name in (contact,ankle,test):
            assert (check/name).read_bytes()==(new/name).read_bytes()
            if model=='chosen':assert (check/name).read_bytes()==(root/name).read_bytes()
        assert len(list(check.rglob('*.ts')))==3
        print(model,filename,sha(patch),len(patch),'bytes, index and isolated fixture verified')
        print(git('apply','--stat',str(file)).decode())
        git('apply','--no-index','-R','--check',str(file),where=check)
        # Run the exact post-apply test file, resolving the remaining imports in this worktree.
        # use.mjs provides the byte-compared model files, without any traces.
        applied=td/'applied'
        (applied/'tests').mkdir(parents=True)
        (applied/'src').symlink_to(root/'src',target_is_directory=True)
        put(applied/test,(check/test).read_bytes())
        with (p/(model+'-applied-tests.txt')).open('w') as log:
            subprocess.run(['node','--single-threaded','--import',str(p/'use.mjs'),'--test','--test-concurrency=1',str(applied/test)],env=dict(os.environ,MODEL=model,NO_COLOR='1'),check=True,stdout=log)
git('diff','--check')
assert not git('diff','--cached','--name-only')
