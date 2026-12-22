import subprocess as sp, json, hashlib, os, sys, time
from pathlib import Path
def git(*args): return sp.check_output(['git',*args],text=True).strip()
p=Path(os.environ['P'])
tip=git('ls-remote','--exit-code','origin','refs/heads/coordination').split()[0]
print(time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),tip)
orders=git('ls-tree','-r','--name-only',tip,'orders').splitlines()
data=sp.check_output(['git','cat-file','--batch'],input=''.join(tip+':'+x+'\n' for x in orders).encode())
messages=[]
for path in orders:
    head,data=data.split(b'\n',1)
    n=int(head.split()[-1])
    body=json.loads(data[:n])
    data=data[n+1:]
    if set(body['to']) & {'contact','all','broadcast','*'}: messages.append((path,body))
print(len(orders),'orders. Contact or broadcast:',messages)
if 'ranges' in sys.argv:
    paths=git('worktree','list','--porcelain').splitlines()
    print(sum(x.startswith('worktree ') for x in paths),'worktrees in Git registry')
    hold=json.loads((Path(git('rev-parse','--git-common-dir'))/'football-research/holdouts.json').read_text())
    overlap=[r for r in hold if r['first']<9880000 and r['end']>9879000]
    print('Shared ranges',len(hold),'overlap',overlap)
    assert not overlap
    matches=sp.run(['rg','--threads','1','--files-with-matches','-g','*.{txt,jsonl,md,json,py,ts,mjs,csv}','-g','!**/contact/**','-g','!**/node_modules/**','-g','!**/.entire/**',r'(^|[^.0-9])9[_,]?879[_,]?[0-9]{3}([^0-9]|$)','.',str(p)],capture_output=True,text=True)
    print('Range matches',matches.stdout,matches.stderr)
    assert matches.returncode in (0,1)
if 'apply' in sys.argv:
    assert git('rev-parse','HEAD')=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
    patch=p/'encounter/encounter.patch'
    h=hashlib.sha256(patch.read_bytes()).hexdigest()
    print('Full prerequisite',h)
    assert h=='357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750'
    assert not git('status','--porcelain','-uno') and not Path('research/phase1').exists()
    git('apply','--check','--whitespace=error-all',str(patch))
    git('apply','--whitespace=error-all',str(patch))
    print('Applied once, working tree only.')
