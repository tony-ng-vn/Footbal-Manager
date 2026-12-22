from pathlib import Path
import datetime, subprocess as sp, json, sys, hashlib, os
D = Path(os.environ['D'])
def call(*args):return sp.check_output(args).decode().strip()
assert call('git','rev-parse','HEAD')=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
tip=call('git','ls-remote','origin','refs/heads/coordination').split()[0]
print(datetime.datetime.now(datetime.timezone.utc).isoformat(),tip)
orders=call('git','ls-tree','-r','--name-only',tip,'orders').splitlines()
data=sp.check_output(['git','cat-file','--batch'],input=''.join(tip+':'+p+'\n' for p in orders).encode())
relevant=[]
for p in orders:
    header,data=data.split(b'\n',1)
    n=int(header.split()[-1])
    order=json.loads(data[:n]);data=data[n+1:]
    if set(order['to']) & {'shoe','all','broadcast','*'}:relevant.append(p)
print(len(orders),'orders. Shoe or broadcast:',relevant)
if 'start' not in sys.argv: sys.exit(0)
holdfile=Path(call('git','rev-parse','--git-common-dir'))/'football-research/holdouts.json'
ranges=json.loads(holdfile.read_text())
overlap=[r for r in ranges if r['first']<9882000 and r['end']>9881000]
print('Shared reservations',len(ranges),'overlap',overlap)
assert not overlap
print('Worktree metadata rows',call('git','worktree','list','--porcelain').count('worktree '))
r=sp.run(['rg','--threads','1','--files-with-matches','--max-filesize','3M','-g','*.{md,json,jsonl,ts,js,mjs,py,txt,csv}','-g','!**/shoe/**','-g','!**/.entire/**','-g','!**/node_modules/**',r'\b9_?881_?\d{3}\b','.',str(D)],text=True,capture_output=True)
assert r.returncode in [0,1],r.stderr
print('Paths mentioning range',r.stdout)
p=D/'encounter'/'encounter.patch'
h=hashlib.sha256(p.read_bytes()).hexdigest()
print('Basis',h)
assert h=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
assert not call('git','status','--porcelain','-uno')
call('git','apply','--check','--whitespace=error-all',str(p))
call('git','apply','--whitespace=error-all',str(p))
print('Applied in isolated working tree only.')
