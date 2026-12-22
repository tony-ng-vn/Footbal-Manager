"""Rebuild a research-only patch without writing to the working index."""
from pathlib import Path
import os, json, subprocess, tempfile, hashlib, sys, time

base='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
out=Path(os.environ['HEADING_DIR'])
folder=Path('research/phase1/heading')
sha=lambda x:hashlib.sha256(x).hexdigest()
def git(*args,**kw):
    return subprocess.run(['git',*args],check=True,capture_output=True,**kw).stdout
assert git('rev-parse','HEAD').decode().strip()==base
assert not git('diff','--name-only',base,'--','src','tests','package.json')
files=sorted(p for p in folder.iterdir() if p.suffix in ('.mjs','.md'))
assert len(files)==15
parts=[]
for p in files:
    assert p.is_file() and not p.is_symlink()
    diff=subprocess.run(['git','diff','--no-ext-diff','--no-index','--binary','--full-index','--','/dev/null',str(p)],capture_output=True)
    assert diff.returncode==1 and diff.stdout.startswith(('diff --git a/'+str(p)+' b/'+str(p)+'\n').encode())
    parts.append(diff.stdout)
patch=b''.join(parts)
assert b'/Users/' not in patch and b'Football-phase1.' not in patch
assert patch.isascii()
manifest={str(p):sha(p.read_bytes()) for p in files}
with tempfile.TemporaryDirectory(dir=out) as temp:
    env={**os.environ,'GIT_INDEX_FILE':str(Path(temp,'index'))}
    git('read-tree',base,env=env)
    git('apply','--cached','--check','--whitespace=error-all','-',env=env,input=patch)
    git('apply','--check','--reverse','--whitespace=error-all','-',input=patch)
    git('apply','--whitespace=error-all','-',cwd=temp,input=patch)
    for p in files: assert Path(temp,p).read_bytes()==p.read_bytes()
    git('apply','--check','--reverse','-',cwd=temp,input=patch)
print('Base check, index check, reverse check, whitespace and disposable byte comparison passed.')
print('files',len(files),'patch bytes',len(patch),'sha256',sha(patch))
plans={p.name:sha(p.read_bytes()) for p in sorted(out.glob('*.md')) if p.name in (
    'protocol.md','courses.md','transfer.md','onset.md','isolate.md','challenge.md')}
assert len(plans)==6
freeze={'base':base,'files':manifest,'plans':plans,'patch':sha(patch),'selection':'backward',
        'decision':'Reject for gameplay. Use the frozen onset rule for falsification only.',
        'development':['2201 original and controlled matched histories'],
        'setAside':['controlled stop and withdrawal','2201 home-7 0.5 m towards centre','83167 stock first 15 s']}
if sys.argv[1]=='freeze':
    with (out/'heading.patch').open('xb') as f: f.write(patch)
    freeze['utc']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
    with (out/'freeze.json').open('x') as f: json.dump(freeze,f,indent=2); f.write('\n')
    print('frozen at',freeze['utc'])
else:
    assert sys.argv[1]=='verify'
    assert (out/'heading.patch').read_bytes()==patch
    original=json.loads((out/'freeze.json').read_text())
    print('frozen at',original.pop('utc'))
    assert original==freeze
    print('Frozen source, protocols and exact patch unchanged.')
