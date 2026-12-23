"""Build the reviewed, cumulative patch without staging or checking out anything."""
from pathlib import Path
import datetime,hashlib,json,os,subprocess,sys
out=Path(__file__).resolve().parent
frozen=json.loads((out/'freeze.json').read_text())
initial=json.loads((out/'inventory.json').read_text())
base=frozen['base']
lab=Path('research/phase1/locomotion/pace')
motor=Path('src/small-match/movement.ts')
export=Path('artifacts/phase1/pace/pinned-export')
patch=out/'pace.patch'
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def command(*args,accepted=(0,),env=os.environ,data=None):
    a=subprocess.run(list(map(str,args)),env=env,input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if a.returncode not in accepted:raise RuntimeError(str(args)+' '+a.stderr.decode())
    return a.stdout
def git(*args,**kw):return command('git',*args,**kw)
assert git('rev-parse','HEAD').decode().strip()==base==initial['base']
assert git('diff','--name-only',base).decode().splitlines()==[str(motor)]
assert git('diff','--cached','--name-only')==b''
prior={Path(k):v for k,v in initial['prior'].items() if k!=str(motor)}
assert all(digest(k)==v for k,v in prior.items())
old=[p for p in prior if not p.is_absolute()]
assert len(old)==8 and all(p.parent==lab.parent for p in old)
extra=sorted([*old,*(Path(k) for k in frozen['sources'] if k!=str(motor)),lab/'README.md'])
files=[motor,*extra]
assert len(files)==23 and len(set(files))==len(files)
assert all(digest(Path(k))==v for k,v in frozen['sources'].items())
payload=git('diff','--binary','--full-index',base,'--',motor)
for file in extra:
    payload+=git('diff','--no-index','--full-index','--binary','--','/dev/null',file,accepted=(1,))
assert payload.count(b'diff --git ')==len(files)
assert b'/Users/' not in payload and b'/private/tmp/' not in payload
if patch.exists():assert patch.read_bytes()==payload
else:patch.open('xb').write(payload)
env=dict(os.environ,GIT_INDEX_FILE=str((export.parent/'pinned.index').resolve()))
git('read-tree',base,env=env)
git('apply','--check','--cached','--whitespace=error-all',patch,env=env)
git('apply','--reverse','--check','--whitespace=error-all',patch)
stats=git('apply','--stat',patch).decode()
(out/'patch-stat.txt').write_text(stats)
export.mkdir(parents=True)
data=git('archive',base,'--','src','research/contact/drills.ts','tests/small-engine.test.ts','tests/small-movement.test.ts','package.json')
command('tar','-xf','-','-C',export,data=data)
for extraArg in [('--check',),()]:
    git('apply','--no-index','--whitespace=error-all','--directory='+str(export),*extraArg,patch)
for p in files:
    assert (export/p).read_bytes()==p.read_bytes(),str(p)
assert not git('diff','--cached','--name-only')
receipt=dict(base=base,created=datetime.datetime.now(datetime.timezone.utc).isoformat(),patch=patch.name,sha256=digest(patch),
             bytes=patch.stat().st_size,files={str(p):digest(p) for p in files},priorPreserved=len(prior),
             checks=['index at base','reverse against working sources','apply to source export','all files byte identical','unchanged actual index'])
with (out/'patch-check.json').open('x') as f:json.dump(receipt,f,indent=2)
print(digest(patch),receipt['bytes'],stats.splitlines()[-1],len(prior),'earlier files protected')
