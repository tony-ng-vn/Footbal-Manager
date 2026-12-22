"""Rebuild and reverse both patch routes in one private index and one private object store."""
from pathlib import Path
import os,sys,tempfile,subprocess,json,hashlib
O=Path(__file__).resolve().parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
prerequisite=O.parent/'encounter/encounter.patch'
priorPin=json.loads((O.parent/'encounter/freeze.json').read_text())['files']
sha=lambda text:hashlib.sha256(text).hexdigest()
assert sha(prerequisite.read_bytes())=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
def git(*args,data=None):
    return subprocess.run(['git','-c','core.fsmonitor=false','-c','index.threads=1','-c','pack.threads=1','-c','core.autocrlf=false',*args],
        input=data,env=env,stdout=subprocess.PIPE,check=True).stdout
def text(*args):return git(*args).decode().strip()
assert text('rev-parse','HEAD')==base and not text('diff','--cached','--name-only')
baseTree=text('rev-parse',base+'^{tree}')
objects=Path(text('rev-parse','--git-path','objects')).resolve()
checked=set(text('diff','--name-only').splitlines())
assert checked=={'src/body/controller.ts','src/physics/motion.ts','src/physics/strike.ts'},checked
def apply(path,rev=False):
    args=['--cached','--whitespace=error-all']+(['--reverse'] if rev else [])+[str(path)]
    git('apply','--check',*args)
    git('apply',*args)
    return text('write-tree')
def members(tree):
    assert not git('diff','--cached','--check',tree)
    return set(text('diff','--cached','--name-only',tree).splitlines())
def verify(paths,trial):
    data=git('cat-file','--batch',data=''.join(':'+x+'\n' for x in paths).encode())
    for path in paths:
        header,data=data.split(b'\n',1)
        size=int(header.split()[-1])
        body,data=data[:size],data[size+1:]
        if trial:assert body==Path(path).read_bytes(),path
        else:assert sha(body)==priorPin[path],path
    assert not data
lab=Path('research/phase1/contact')
added=[str(x) for x in sorted(lab.iterdir())]
assert len(added)==5 and all(x.endswith(('.md','.mjs')) for x in added)
increment=set(added+['research/phase1/encounter/duel.mjs','research/phase1/encounter/limbs.mjs','src/physics/motion.ts','src/physics/strike.ts'])
with tempfile.TemporaryDirectory(prefix='contact-proof-',dir=O) as directory:
    temp=Path(directory)
    (temp/'objects').mkdir()
    env.update(GIT_INDEX_FILE=str(temp/'index'),GIT_OBJECT_DIRECTORY=str(temp/'objects'),GIT_ALTERNATE_OBJECT_DIRECTORIES=str(objects))
    git('read-tree',base)
    prior=apply(prerequisite)
    assert prior=='6cef705e027b27eab79203602bf224c6e27845b3',prior
    before=members(base)
    assert len(before)==51
    verify(sorted(before),False)
    full=before|increment
    assert len(full)==58
    assert {str(x) for x in lab.parent.rglob('*') if x.is_file()}=={x for x in full if x.startswith('research/')}
    print('Reviewed base',base,'original tree',baseTree)
    print('Prerequisite tree',prior,len(before),'paths match the frozen encounter')
    blobs=[]
    for path in sorted(increment):
        data=Path(path).read_bytes()
        assert data.endswith(b'\n')
        if path in added:assert data.isascii()
        key=git('hash-object','-w','--stdin',data=data).decode().strip()
        blobs.append('100644 '+key+'\t'+path+'\n')
    git('update-index','--index-info',data=''.join(blobs).encode())
    final=text('write-tree')
    assert members(base)==full and members(prior)==increment
    verify(sorted(full),True)
    print('Final tree',final,len(full),'paths',len(increment),'changed from encounter')
    for start,name in [(baseTree,'contact.patch'),(prior,'contact-increment.patch')]:
        out=O/name
        data=git('diff','--cached','--full-index','--binary','--no-ext-diff','--no-textconv',start)
        assert data.endswith(b'\n')
        assert all(line.isascii() for line in data.splitlines() if line.startswith(b'+'))
        for rejected in [b'/Users/',b'node_modules/',b'.entire/',b'GIT binary patch',b'Football-phase1.']:assert rejected not in data
        if '--verify' in sys.argv:assert out.read_bytes()==data
        else:
            with out.open('xb') as f:f.write(data)
        assert apply(out,True)==start
        assert apply(out)==final
        assert members(base)==full and members(prior)==increment
        verify(sorted(full),True)
        print(out.name,len(data),'bytes SHA-256',sha(data),'forward and reverse tree IDs, whitespace, exact contents verified')
    print(git('diff','--cached','--stat',prior).decode())
