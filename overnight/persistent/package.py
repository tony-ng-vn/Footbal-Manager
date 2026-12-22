"""Generate clean portable patches, then apply and reverse them offline in ignored scratch."""
import json,os,hashlib,subprocess,datetime
from pathlib import Path
P=Path(os.environ['P']); O=P/'persistent'; C=P/'compression'
root=Path('artifacts/phase1/persistent')
W=root/'work'
metadata=json.loads((C/'PATCHES.json').read_text())
base=metadata['base']
def git(*args):
 return subprocess.check_output(['git',*map(str,args)])
def sha(data):return hashlib.sha256(data).hexdigest()
assert git('rev-parse','HEAD').decode().strip()==base
assert not git('diff','--name-only',base,'--','src','tests')
rules=Path('src/small-match/rules')
src={p.relative_to(W):p.read_bytes() for p in sorted(W.rglob('*.ts'))}
assert len(src)==9
for p in ('compression','contact','frame','support','pressure'):
 assert src[rules/(p+'.ts')]==(root/'r27'/rules/(p+'.ts')).read_bytes()
raw={p:git('show',base+':'+str(p)) for p in src if p.exists()}
assert len(raw)==3
arm=metadata['arms']['both']
assert sha((C/arm['file']).read_bytes())==arm['sha256']
both={p:(root/'both'/p).read_bytes() if (root/'both'/p).exists() else d for p,d in raw.items()}
for p,h in arm['files'].items():
 data=(root/'both'/p).read_bytes();assert sha(data)==h;both[Path(p)]=data
frame=rules/'frame.ts'
marker=b'// The engine supplies its own integrator.'
standalone={p:x for p,x in src.items() if p.name in ['compression.ts','pressure.ts','compression.test.ts','pressure.test.ts']}
standalone[frame]=src[frame].split(marker)[0]+marker+raw[frame].split(marker)[1]
standalone[rules/'contact.ts']=raw[rules/'contact.ts']
out={'base':base,'generatedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'verifiedInputs':{k:v['sha256'] for k,v in metadata['arms'].items()}}
def write(d,files):
 d.mkdir(exist_ok=False,parents=True)
 for p,data in files.items():
  f=d/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data)
def contents(d):
 return {p.relative_to(d):p.read_bytes() for p in d.rglob('*.ts')}
def diff(a,b):
 out=bytearray()
 for p in sorted(contents(b)):
  q=a/p
  run=subprocess.run(['git','diff','--no-index','--binary','--full-index',str(q) if q.exists() else '/dev/null',str(b/p)],stdout=subprocess.PIPE)
  assert run.returncode in [0,1]
  out.extend(run.stdout.replace((str(a)+'/').encode(),b'').replace((str(b)+'/').encode(),b''))
 assert b'artifacts/' not in out and b'/Users/' not in out and b'\r' not in out
 return bytes(out)
def build(name,start,goal,folder,isbase):
 d=root/('before-'+name)
 target=root/('target-'+name)
 write(d,start);write(target,goal)
 data=diff(d,target)
 dest=O/(name+'.patch')
 with dest.open('xb') as o:o.write(data)
 if isbase:git('apply','--cached','--check','--whitespace=error-all',dest)
 command=['apply','--no-index','--whitespace=error-all','--directory='+str(d)]
 git(*command,'--check',dest);git(*command,dest)
 assert contents(d)==goal
 git(*command,'--reverse',dest)
 assert contents(d)==start
 if folder:
  d=root/folder;write(d,start)
  git('apply','--no-index','--whitespace=error-all','--directory='+str(d),dest)
  assert contents(d)==goal
 out[name]={'sha256':sha(data),'bytes':len(data),'from':base if isbase else arm['sha256'],'check':True,'applyReverse':True,
    'files':{str(p):sha(x) for p,x in goal.items()}}
build('solver',raw,standalone,'single',True)
build('full',raw,src,'verified',True)
build('after-both',both,src,None,False)
text=src[rules/'contact.ts'].decode()
prior=raw[rules/'contact.ts'].decode()
guards=lambda s:[l.strip() for l in s.splitlines() if '++impacts >' in l or 'impacts = 0' in l]
assert guards(text)==guards(prior) and len(guards(text))==3
out['guards']=guards(text)
out['sources']={p.name:sha(p.read_bytes()) for p in [O/'pairs.mjs',O/'cases.mjs',O/'PROTOCOL.md',P/'ball/rounded/witnesses.json',P/'receipts/pinch-ideal.json',C/'lab.mjs',C/'caller/trace.mjs',C/'stress.mjs',C/'angles.mjs']}
with (O/'FREEZE.json').open('x') as f:json.dump(out,f,indent=2)
for k in ['solver','full','after-both']:print(k,out[k]['sha256'],out[k]['bytes'],out[k]['applyReverse'])
print('Unchanged guards',out['guards'])
