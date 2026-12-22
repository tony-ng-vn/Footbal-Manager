import subprocess,json
def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
sha=git('ls-remote','origin','refs/heads/coordination').split()[0]
print(sha)
files=git('ls-tree','-r','--name-only',sha).splitlines()
for path in files:
 if not path.startswith('orders/'): continue
 order=json.loads(git('show',sha+':'+path))
 roles=set(order['to'])&{'physics','all','compression'}
 if not roles: continue
 for role in sorted(roles):
  key=path[7:-5]
  rows=[json.loads(git('show',sha+':'+f)) for f in files if f.startswith('reports/'+key+'/'+role+'/')]
  print(key,role,order['review'],','.join(r['status'] for r in rows),order['text'][:110])
