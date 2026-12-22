from pathlib import Path
import subprocess, os, json, hashlib, sys
def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
D=Path(os.environ["D"])
O=D/'across'
T=D/'timing'
base="fa0d8af952a83b95c6d4e3617247448be6d6aa90"
assert git('rev-parse','HEAD')==base
sha1=git('ls-remote','--exit-code','origin','refs/heads/coordination').split()[0]
if sha1!=git('rev-parse','origin/coordination'):
 git('fetch','--no-tags','--no-write-fetch-head','--no-recurse-submodules','--refmap=','origin',sha1)
orders=git('ls-tree','-r','--name-only',sha1,'orders').splitlines()
stream=subprocess.check_output(['git','cat-file','--batch'],input=''.join(f'{sha1}:{name}\n' for name in orders).encode())
for name in orders:
 head,stream=stream.split(b'\n',1)
 n=int(head.split()[-1])
 info=json.loads(stream[:n])
 stream=stream[n+1:]
 if any(t in info['to'] for t in ['across','*','all']):print(name,info)
print('Coordination',sha1,len(orders),'orders read for all, * and across')
if '--coord' in sys.argv:sys.exit()
rec=json.loads((T/'RESULT.json').read_text())
assert rec['head']==base
for k,v in rec['sha256'].items():assert sha(T/k)==v,k
f=json.loads((T/'freeze.json').read_text())
assert f['base']==base
for k,v in f['evidence'].items():assert sha(T/k)==v,k
patch=T/'timing.patch'
assert sha(patch)=='6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547'
print(base,patch.name,sha(patch),len(rec['sha256']),'archive hashes,',len(f['evidence']),'study dependencies match')
if '--apply' in sys.argv:
 assert not git('status','--porcelain','--untracked-files=no')
 assert git('status','--porcelain') in ['?? .entire/','']
 assert not Path('research/phase1').exists() or not any(x.exists() for x in map(Path,['research/phase1/feet','research/phase1/timing']))
 r=json.loads((Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json').read_text())
 assert not [x for x in r if x['first']<9884000 and x['end']>=9883000]
 print(len(r),'prior reservations checked, no overlap.')
 p=subprocess.run(['rg','--threads','1','--no-heading','-l','-g','*.{md,json,txt,py,ts,mjs,jsonl}','-g','!**/across/**','-g','!**/redirect/**',r'(^|[^.0-9])9[_,]?883[_,]?[0-9]{3}([^0-9]|$)',str(D),'.'],text=True,capture_output=True)
 assert p.returncode in [0,1],p.stderr
 print('Range mentions excluding own folder and separate redirect project (reservation 9880,9889):',p.stdout)
 git('apply','--check','--whitespace=error',str(patch))
 print('Clean tracked checkout plus excluded .entire, forward check OK. Applying only timing.patch.')
 git('apply','--whitespace=error',str(patch))
git('apply','--reverse','--check',str(patch))
for k,v in f['files'].items():assert sha(Path(k))==v,k
print(len(f['files']),'frozen source/data files match after application. Reverse check OK.')
print('Node',subprocess.check_output(['node','--version'],text=True).strip())
