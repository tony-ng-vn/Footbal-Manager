from tempo import D,Tape,sim
import subprocess,json
info=json.loads((D/'tempo-recount.json').read_text())['swap'][2]
assert len(info)==1
example=info[0];s=example['seed']
assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
events=Tape().events(s,'swap')
r=[z for z in sim(events)[0] if z['at']==example['pass_at']]
assert len(r)==1
n=int(example['receive2_at']+2)
inputs=dict(seed=s,seconds=n,arm='swap',rows=r,events=[e for e in events if e['time']<=n])
dest=D/'tempo-counter.json'
assert not dest.exists()
q=subprocess.run(['node',str(D/'tempo-probe.mjs')],input=json.dumps(inputs),capture_output=True,text=True)
if q.returncode:print(q.stderr[:500]);raise SystemExit(q.returncode)
d=json.loads(q.stdout)
with dest.open('x') as out:json.dump(d,out)
x=d['rows'][0]
print('verified',d['events'],'events. angle',x['angle'],'delay',x['delay'])
for k in x['sight'][12:18]:print(k[0],round(k[1],3),k[5],k[6],round(k[7],2),k[8],k[10])
