"""Account for native tuple types before verifying the serialized 48 cases."""
import os,sys,json,runpy,contextlib,hashlib,collections
from pathlib import Path
p=Path(__file__).resolve().parent
path=p/'factor-score.py'
assert hashlib.sha256(path.read_bytes()).hexdigest()=='a877e225a27f03cc7ee3364e4f4ec1b650c2896a7d7d7e09bae30a15c17552fe'
env=runpy.run_path(str(path));saved=json.loads((p/'factor-report.json').read_bytes())
with open(os.devnull,'w') as f,contextlib.redirect_stdout(f):live=env['compute'](env['SEEDS'])
diff=[]
def check(a,b,path):
 if type(a)!=type(b):
  assert type(a)==list and type(b)==tuple and path[:1]==['tests'] and path[3]=='pairs',(path,type(a),type(b))
  diff.append(path)
 if isinstance(a,dict):
  assert set(a)==set(b),path
  for k in a:check(a[k],b[k],path+[k])
 elif isinstance(a,list):
  assert len(a)==len(b),path
  for i,x in enumerate(a):check(x,b[i],path+[i])
 else: assert a==b,path
check(saved,live,[])
assert saved==json.loads(json.dumps(live))
assert len(diff)==len(env['stats'])*3*4
print('Same values. JSON list vs tuple only:',len(diff),'pairs. First:',diff[0])
def d(t):return t[0]-t[1]
for k in 'KRV':
 n='KRV'.index(k)
 for metric in ('shoot','boxStrikes','mateIntoBox','boxVisits'):
  sign,delta=collections.Counter(),[]
  for seed,games in saved['raw'].items():
   for i,x in games.items():
    if i[n]=='1':continue
    j=i[:n]+'1'+i[n+1:]
    old=d(x['metrics'][metric]);new=d(games[j]['metrics'][metric])
    delta.append(new-old)
    sign[('+' if old>0 else '-' if old<0 else '0')+('+' if new>0 else '-' if new<0 else '0')]+=1
  assert sum(sign.values())==24 and len(delta)==24
  print(k,metric,min(delta),max(delta),dict(sign))
print('Verified all eight combinations in six seeds')
