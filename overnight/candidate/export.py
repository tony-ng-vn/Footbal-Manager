"""Export from the existing checkout without touching its index or object store."""
from pathlib import Path
import hashlib,os,json,subprocess as sp,sys,tempfile
here=Path(__file__).resolve().parent
parent=here.parent
base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
review='598770378ebaa22fd39c215e9191facd3ae9bc2c350139e7dcc72687f99f6c18'
watch='652e701f2a6922cc0457d1ac800e6b11d3c6c68b14c58df4de38a34cb802d4b2'
lab=Path('research/phase1/candidate')
source=Path.cwd()
def sha(data):return hashlib.sha256(data).hexdigest()
def sha_file(path):return sha(Path(path).read_bytes())
def run_git(*args,env=None,raw=None):
    return sp.check_output(['git',*args],env=env,input=raw).decode().strip()
def git(*args):return run_git(*args)
def generated(name,content):
    file=here/name
    if '--save' in sys.argv:
        with file.open('xb') as out:out.write(content)
    else:
        assert file.read_bytes()==content,'Mismatch regenerating '+name
def numstat(block):return [r.split('\t')[-1] for r in run_git('apply','--numstat','-',raw=block).splitlines()]
def inventory():
    tracked=set(git('diff','--name-only',base).splitlines())
    loose=set(git('ls-files','--others','--exclude-standard','--','player.html','research/phase1').splitlines())
    assert not git('diff','--cached','--name-only')
    return tracked|loose
def patch_one(path):
    p=sp.run(['git','-c','color.ui=never','diff','--no-index','--no-ext-diff','--no-textconv','--binary','--full-index',
        '--src-prefix=a/','--dst-prefix=b/','--','/dev/null',path],stdout=sp.PIPE)
    assert p.returncode==1 and p.stdout.startswith(b'diff --git a/'),path
    return p.stdout
assert git('rev-parse','HEAD')==base
assert git('rev-parse','--show-toplevel')==str(source)
git('diff','--check',base)
receipt=json.loads((here/'inputs.json').read_bytes())
assert receipt['base']==base and receipt['manifest']==review
manifest=parent/'receipts/full-joint.json'
assert sha_file(manifest)==review
entries=[{'path':'watch/watch.patch','sha256':watch},*json.loads(manifest.read_bytes())['changes']]
assert len(entries)==4 and entries==receipt['patches']
origins={}
blocks=[]
for meta in entries:
    block=(parent/meta['path']).read_bytes()
    assert meta['sha256']==sha(block) and block.endswith(b'\n')
    blocks.append(block)
    for name in numstat(block):
        assert name not in origins
        origins[name]=meta['path']
assert len(origins)==29 and origins.keys()==receipt['files'].keys()
for name,expected in receipt['files'].items():assert sha_file(name)==expected,name
added=sorted(str(p) for p in lab.iterdir())
assert len(added)==25
for name in added:
    p=Path(name)
    assert name not in origins and p.is_file() and not p.is_symlink() and p.suffix in ['.ts','.mjs','.m','.sh','.md','.html','.css']
    assert p.read_bytes().isascii(),name
    origins[name]='candidate'
all_paths=sorted(origins)
assert inventory()==set(all_paths)
increment=b''.join(patch_one(f) for f in added)
whole=b''.join(blocks)+increment
assert numstat(increment)==added
assert len(numstat(whole))==len(all_paths) and sorted(numstat(whole))==all_paths
for token in [b'/Users/',b'/private/tmp/',b'/var/folders/',b'.entire/',b'Football-phase1.',b'GIT binary patch']:
    assert token not in whole,token
for data in [whole,increment]:
    run_git('apply','--reverse','--check','--whitespace=error-all','-',raw=data)
files={p:{'origin':origins[p],'sha256':sha_file(p)} for p in all_paths}
print('Source unchanged for all 29 inputs. New files:',len(added),flush=True)
objects=git('rev-parse','--path-format=absolute','--git-path','objects')
with tempfile.TemporaryDirectory(dir=here,prefix='proof with spaces ') as folder:
    tmp=Path(folder)
    store=tmp/'objects'
    store.mkdir()
    env=dict(os.environ,GIT_INDEX_FILE=str(tmp/'index'),GIT_OBJECT_DIRECTORY=str(store),
        GIT_ALTERNATE_OBJECT_DIRECTORIES=objects,GIT_OPTIONAL_LOCKS='0')
    def private(*args,raw=None):return run_git(*args,env=env,raw=raw)
    def apply(block,*args):return private('apply','--cached','--whitespace=error-all',*args,'-',raw=block)
    private('read-tree',base)
    assert private('write-tree')==git('rev-parse',base+'^{tree}')
    apply(whole,'--check')
    apply(whole)
    tree=private('write-tree')
    assert sorted(private('diff','--cached','--name-only',base).splitlines())==all_paths
    private('diff','--cached','--check',base)
    materialized=tmp/'changed files'
    materialized.mkdir()
    private('checkout-index','--prefix='+str(materialized)+'/', '--',*all_paths)
    for name,row in files.items():
        f=materialized/name
        assert f.is_file() and not f.is_symlink()
        assert sha_file(f)==row['sha256'],name
    apply(increment,'--reverse')
    joint_tree=private('write-tree')
    assert sorted(private('diff','--cached','--name-only',base).splitlines())==sorted(receipt['files'])
    apply(increment,'--check')
    apply(increment)
    assert private('write-tree')==tree
    apply(whole,'--reverse')
    assert private('write-tree')==git('rev-parse',base+'^{tree}')
    print('Strict forward and reverse applications, exact bytes and independent increment match:',tree,flush=True)
    if '--rebuild' in sys.argv:
        # Assemble just the lab modules from the disposable index. Use the same
        # checkout for the runtime whose patched bytes were all checked above.
        module=tmp/'lab modules'
        module.mkdir()
        (module/'research').mkdir()
        (materialized/'research/phase1').rename(module/'research/phase1')
        for name in ['src','public','node_modules','package.json','tsconfig.json']:
            target=source/name
            if name=='tsconfig.json' and not target.exists():continue
            (module/name).symlink_to(target.resolve(strict=True),target_is_directory=target.is_dir())
        output=tmp/'portable files'
        sp.run(['bash',str(lab/'rebuild.sh'),str(output),str(here/'episodes.json')],cwd=module,check=True)
        for name in ['episodes.json','Player Lab.html']:
            a,b=output/name,here/name
            print('Rebuilt',name,a.stat().st_size,sha_file(a),'expected',sha_file(b),flush=True)
            assert a.read_bytes()==b.read_bytes(),name
assert inventory()==set(all_paths)
assert (parent/'watch/Player Lab.html').read_bytes()==(here/'Player Lab - Original.html').read_bytes()
assert sha_file(here/'episodes.json')=='2d17de2b5ed3da59a79eedde71561e3707b2ab5ade85de50dfc18efbbe8d0688'
changes=''.join(files[p]['origin']+'\t'+p+'\n' for p in all_paths)
result={'base':base,'manifest':review,'appliedOnce':entries,'watchAndJointTree':joint_tree,'fullTree':tree,'paths':files}
for name,data,count in [('candidate.patch',whole,len(all_paths)),('candidate-after-joint.patch',increment,len(added))]:
    result[name]={'bytes':len(data),'sha256':sha(data),'paths':count}
    print(name,result[name],flush=True)
    generated(name,data)
generated('scope.json',(json.dumps(result,indent=2)+'\n').encode())
generated('changed-paths.txt',changes.encode())
print('Verified original, source scope and removal of the temporary index, private objects and temporary module folder.')
