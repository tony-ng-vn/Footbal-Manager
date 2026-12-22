"""Build and verify both local patch routes without changing the checkout or its index."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile
C=Path(__file__).resolve().parent
E=C.parent
D=Path('research/phase1/encounter-clock')
seal=json.loads((C/'freeze.json').read_text())
base=seal['base']
prereq=E/'encounter.patch'
sha=lambda value:hashlib.sha256(value).hexdigest()
assert sha(prereq.read_bytes())=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
assert (D/'seal.json').read_bytes()==(C/'freeze.json').read_bytes()
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
    return subprocess.run(['git','-c','core.fsmonitor=false','-c','index.threads=1','-c','pack.threads=1',
                           '-c','core.autocrlf=false',*args],input=data,env=env,stdout=subprocess.PIPE,check=True).stdout
def text(*args): return git(*args).decode().strip()
assert text('rev-parse','HEAD')==base and not text('diff','--cached','--name-only')
objects=Path(text('rev-parse','--git-path','objects')).resolve()
def apply(file):
    args=['--cached','--whitespace=error-all',str(file)]
    git('apply','--check',*args)
    git('apply',*args)
    return text('write-tree')
def scope(tree): return set(text('diff','--cached','--name-only',tree).splitlines())
def match(tree,files):
    assert not git('diff','--cached','--check',tree)
    assert scope(tree)==set(files)
    keys=[':'+p for p in files]
    data=git('cat-file','--batch',data=('\n'.join(keys)+'\n').encode())
    for p in files:
        h,data=data.split(b'\n',1)
        n=int(h.split()[-1])
        blob,data=data[:n],data[n+1:]
        assert blob==Path(p).read_bytes(),p
        if p!=str(D/'seal.json'):assert sha(blob)==seal['source'][p],p
    assert not data
with tempfile.TemporaryDirectory(dir=C,prefix='private-proof-') as tmp:
    work=Path(tmp)
    (work/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(work/'index'),GIT_OBJECT_DIRECTORY=str(work/'objects'),
               GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    prior=apply(prereq)
    assert prior=='6cef705e027b27eab79203602bf224c6e27845b3'
    old=sorted(scope(base))
    assert len(old)==51
    match(base,old)
    delta=sorted(str(p) for p in D.rglob('*') if p.is_file())
    assert set(delta)=={p for p in seal['source'] if p.startswith(str(D)+'/')}|{str(D/'seal.json')}
    records=[]
    for path in delta:
        obj=git('hash-object','-w','--stdin',data=Path(path).read_bytes()).decode().strip()
        records.append('100644 '+obj+'\t'+path+'\n')
    git('update-index','--index-info',data=''.join(records).encode())
    finished=text('write-tree')
    full=old+delta
    print('Base',base,'encounter',prior,'clock',finished)
    print('Prior',len(old),'new',len(delta),'total',len(full))
    for tree,name,files in [(base,'clock.patch',full),(prior,'clock-increment.patch',delta)]:
        match(tree,files)
        data=git('diff','--cached','--binary','--no-ext-diff','--no-textconv','--full-index',tree)
        assert data.decode('ascii').endswith('\n')
        for bad in [b'/Users/',b'.entire/',b'GIT binary patch',b'node_modules/',b'Football-phase1.']:
            assert bad not in data,bad
        out=C/name
        if '--verify' in sys.argv:
            assert data==out.read_bytes()
        else:
            with out.open('xb') as f: f.write(data)
        print(name,len(data),'bytes SHA256',sha(data))
        git('apply','--reverse','--check','--whitespace=error-all',str(out))
        git('read-tree',tree)
        assert apply(out)==finished
        match(base,full)
        print('Checked reverse, clean forward application, tree identity, scope, whitespace and all bytes.')
    print(git('diff','--cached','--stat',prior).decode())
