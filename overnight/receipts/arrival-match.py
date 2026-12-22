from arrival import json,D,math,report,save,velocity
from tempo import sim, Tape, SEEDS,xy
import subprocess,sys
from collections import Counter
def measure(seed,arm='base'):
    events=[e for e in Tape().events(seed,arm) if e['time']<=300+1e-9]
    rows,summary=sim(events)
    keep=[r for r in rows if .8<=r['travel']<=4.5]
    samples=[];by={(e['player'],e['time']):xy(e) for e in events if e['kind'] in ('touch','strike')}
    for r in keep:
        p=by[r['passer'],r['at']];q=by[r['actor'],r['when']]
        assert abs(math.dist(p,q)-r['incoming'])<1e-8
        samples.append(dict(actor=r['actor'],chord=velocity(p,q,r['travel']),length=r['incoming'],when=r['when']))
    body=dict(arm=arm,seed=seed,seconds=300,reads=samples,events=events)
    raw=subprocess.run(['node','--single-threaded',str(D/'arrival-match.mjs')],input=json.dumps(body),capture_output=True,text=True)
    if raw.returncode: print(raw.stderr[:680]);raise SystemExit(2)
    data=json.loads(raw.stdout);rr=data.pop('reads')
    assert len(rr)==len(keep)
    return rr,dict(passes=dict(summary),length=len(rows)-len(keep),match=data)
if __name__=='__main__':
    assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
    assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
    choice=sys.argv[1]
    arm=sys.argv[2] if len(sys.argv)>2 else 'base'
    suffix='' if arm=='base' else '-'+arm
    assert arm in ('base','swap','flip')
    if choice=='all':
        inputs=[json.loads((D/('arrival-sim'+str(i)+suffix+'.json')).read_text()) for i in SEEDS]
        save('all'+suffix,dict(n_games=len(inputs),counts=report([r for batch in inputs for r in batch['readings']])))
    else:
        seed=int(choice);assert seed in SEEDS
        name='sim'+str(seed)+suffix
        assert not (D/(f'arrival-{name}.json')).exists()
        rows,counts=measure(seed,arm)
        save(name,dict(audit=counts,readings=rows,counts=report(rows)))
