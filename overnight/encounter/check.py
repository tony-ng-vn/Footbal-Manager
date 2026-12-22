import subprocess as sp, json,hashlib,os,sys,time
from pathlib import Path
def call(*args): return sp.check_output(args).decode().strip()
p=Path(os.environ['P'])
tip=call('git','ls-remote','origin','refs/heads/coordination').split()[0]
print(time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),tip)
orders=call('git','ls-tree','-r','--name-only',tip,'orders').splitlines()
data=sp.check_output(['git','cat-file','--batch'],input=''.join(tip+':'+i+'\n' for i in orders).encode())
messages=[]
for path in orders:
 meta,data=data.split(b'\n',1)
 n=int(meta.split()[-1]); order=json.loads(data[:n]);data=data[n+1:]
 if set(order['to']) & {'encounter','all','broadcast','*'}:messages.append(path)
print(len(orders),'orders. Encounter or broadcast:',messages)
if 'start' not in sys.argv:sys.exit(0)
hold=json.loads((Path(call('git','rev-parse','--git-common-dir'))/'football-research/holdouts.json').read_text())
overlap=[r for r in hold if r['first']<9869000 and r['end']>9868000]
print('Shared ranges',len(hold),'overlap',overlap)
assert not overlap
matches=sp.run(['rg','--threads','1','--files-with-matches','-g','*.txt','-g','*.jsonl','-g','*.md','-g','*.json','-g','*.py','-g','*.ts','-g','*.mjs','-g','!**/encounter/**','-g','!**/node_modules/**','-g','!**/.entire/**',r'\b9_?868_?[0-9]{3}\b','.',str(p)],capture_output=True,text=True)
print('Range matches',matches.stdout,matches.stderr)
assert matches.returncode in (0,1) and all(line in (str(p/'OVERNIGHT.md'),str(p/'timing/reservations.py')) for line in matches.stdout.splitlines())
assert call('git','rev-parse','HEAD')=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
patch=p/'timing/timing.patch'
h=hashlib.sha256(patch.read_bytes()).hexdigest()
print('Full prerequisite',h)
assert h=='6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547'
assert not call('git','status','--porcelain','-uno')
print(call('git','apply','--stat',str(patch)))
call('git','apply','--check','--whitespace=error-all',str(patch))
call('git','apply','--whitespace=error-all',str(patch))
print('Applied once, working tree only.')
