import json,subprocess
def git(*a): return subprocess.check_output(['git',*a],text=True).strip()
rev=git('ls-remote','origin','refs/heads/coordination').split()[0]
print(rev)
paths=git('ls-tree','-r','--name-only',rev,'orders','reports').splitlines()
for path in paths:
 if not path.startswith('orders/'): continue
 order=json.loads(git('show',rev+':'+path))
 if not set(order['to'])&{'physics','all','persistent'}: continue
 key=path[7:-5]
 reports=[json.loads(git('show',rev+':'+p)) for p in paths if p.startswith('reports/'+key+'/physics/')]
 print(key,order['to'],[r['status'] for r in reports],order['text'][:105])
