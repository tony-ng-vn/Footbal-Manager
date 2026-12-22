from arrival import D,json,report,save,math
import subprocess,sys
r=subprocess.run(['node','--single-threaded','--import',str(D.parent/'timing/local.mjs'),str(D/'arrival-lab.mjs'),sys.argv[1]],capture_output=True,text=True)
if r.returncode:print(r.stderr[:555]);raise SystemExit(2)
data=json.loads(r.stdout)
rows=data.pop('valid')
data['replayed_groups']=data.pop('counts')
by={s:{r['key']:r for r in rows if r['side']==s} for s in ('Right','Left')}
a,b=by.values();keys=a.keys()&b.keys()
one={**b,**a}
assert len(one)==data['hits'] and len(a)+len(b)==len(rows)
data.update(lateral_keys=dict(both=len(keys),right_only=len(a.keys()-keys),left_only=len(b.keys()-keys),neither=data['inputs']-len(one)),
   max_asymmetry=max(abs(a[k]['stamp']-b[k]['stamp']) for k in keys),counts=report(one.values()),
   per_side={s:report(vals.values()) for s,vals in by.items()},
   duration_subset=report([r for r in one.values() if .8<=r['stamp']<=4.5]))
key='lab'
if len(sys.argv)>2 and sys.argv[2]=='verify':
  original=json.loads((D/'arrival-lab.json').read_text())
  assert original=={k:v for k,v in data.items() if k!='replayed_groups'}
  with (D/'arrival-lab-verification.json').open('x') as f:json.dump(data['replayed_groups'],f,indent=1)
  print('Replayed all frozen chosen starts and score measurements',data['inputs'])
else:save(key,data)
