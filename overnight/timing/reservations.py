import json, os, subprocess
from pathlib import Path
def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
sha=git('rev-parse','origin/coordination')
orders=git('ls-tree','-r','--name-only',sha,'orders').splitlines()
bodies=subprocess.run(['git','cat-file','--batch'],input=''.join(f'{sha}:{x}\n' for x in orders),text=True,capture_output=True,check=True).stdout.encode()
for name in orders:
 head,bodies=bodies.split(b'\n',1)
 size=int(head.split()[-1])
 rec=json.loads(bodies[:size])
 bodies=bodies[size+1:]
 if any(r in rec['to'] for r in ['all','timing','*']): print(name,rec['to'])
print(sha,len(orders),'orders read for timing and broadcast')
reg=Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json'
rows=json.loads(reg.read_text())
hits=[r for r in rows if r['first']<9868000 and r['end']>9867000]
print(len(rows),'holdout ranges, overlapping:',hits)
assert not hits
p=subprocess.run(['rg','--threads','1','--no-heading','-l','-g','*.{md,py,ts,json,mjs,txt,jsonl}','-g','!timing/**','-g','!**/timing/**',r'(^|[^.0-9])9[_,]?867[_,]?[0-9]{3}([^0-9]|$)',os.environ['D'],'.'],text=True,capture_output=True)
assert p.returncode in [0,1], p.stderr
print('Standalone block matches before reservation, excluding timing outputs:')
print(p.stdout)
