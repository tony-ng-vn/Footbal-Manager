from tempo import D,Tape
import subprocess,json,sys,os
s=int(sys.argv[1])
assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
d=json.loads((D/'tempo-focus.json').read_text())
r=d['seeds'][str(s)]
others=[x for x in d['fast'] if x['seed']==s]
r.extend(x for x in others if x['delivered'] and x['outgoing']>=4 and 45<=x['angle']<135)
if s==83167:r.append(next(x for x in others if x['delay']==0))
if s==2203:r.append(next(x for x in others if x['delay']>0))
r=list({x['at']:x for x in r}.values())
seconds=int(max(x['when'] for x in r))+2
events=[x for x in Tape().events(s,'base') if x['time']<=seconds+1e-9]
out=D/f'tempo-trace-{s}.json'
assert not out.exists()
a=subprocess.run(['node',str(D/'tempo-probe.mjs')],input=json.dumps(dict(seed=s,seconds=seconds,rows=r,events=events)),
                 stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
if a.returncode:
 print(a.stderr[:460]);raise SystemExit(2)
z=json.loads(a.stdout)
assert z['events']==len(events)
with out.open('x') as f: json.dump(z,f,separators=(',',':'))
print(s,seconds,len(r),len(events),z['digest'][:10])
