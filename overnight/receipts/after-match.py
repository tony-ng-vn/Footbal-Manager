"""Measure identical windows on the reviewed simulation using original physical contact times."""
from afterplay import *
from retention import Tape,SEEDS
import sys, subprocess, time
def pairs(seed,arm):
 j=rowkey(arm,seed)
 index=read(f'space-{j}.json')
 raw=unz(f'run-cues{j}.json.gz')
 digest0=raw['digest']
 assert digest0==index['digest']==read(f'arrival-sim{j}.json')['audit']['match']['prefix']
 assert digest((D/f'run-cues{j}.json.gz').read_bytes())==read(f'run-sim{j}.json')['sha256']
 rs={(q['release'],q['actor']):q for q in raw['reads']}
 tasks=[(s,rs[(s['time'],s['id'])]) for s in index['rows']]
 events=[v for v in Tape().events(seed,arm) if v['time']<=300+1e-9]
 wanted=sorted({n for _,r in tasks for n in range(r['e'],min(r['e']+28,6001))})
 js=D/'after-frames.mjs'
 opts=dict(seed=seed,arm=arm,frames=wanted,digest=digest0)
 p=subprocess.run(['node','--single-threaded',str(js)],input=json.dumps(opts),text=True,capture_output=True)
 if p.returncode:raise AssertionError(p.stderr[:630])
 data=json.loads(p.stdout)
 assert data['digest']==digest0
 d={}
 for i,z in data['out'].items():
    if z is None:d[int(i)]='restart'
    else:
        assert len(z[2])==22
        d[int(i)]={'ball':complex(*z[:2]),**{id:complex(*u) for id,u in z[2].items()}}
 output=[]
 for s,r in tasks:
    t0=r['time'];e=r['e'];actor=r['actor']
    assert e<=20*t0+1e-7 and 20*t0<=e+1.0000001,(e,t0)
    assert s['id']==actor and s['time']==r['release']
    assert d[e][actor]==complex(*r['route'][-1][2:4])
    assert d[e]['ball']==complex(*r['ballEnd'])
    hits=[]
    for u in events:
        t=u['time']
        if t<t0-1e-9 or t>t0+1.2+1e-9 or u['kind']=='control':continue
        who=u.get('player')
        own=actor==who
        if u['kind'] not in ('touch','strike'):what='restart' if u['kind']=='restart' else 'break'
        elif not own:what='other'
        elif u['kind']=='strike' and u['action'] in ('pass','shoot'):what='shot' if u['action']=='shoot' else 'pass'
        else:continue
        hits.append([what,round(t-t0,6),own])
    tag=hits[0] if hits else None
    group={}
    for tick in range(e,min(e+28,6001)):
        group[tick]=d[tick]
        if any(l=='restart' and dt<=tick/20-t0+1e-7 for l,dt,_ in hits):group[tick]='restart'
    sample=make(s,group,t0*20,20,actor,tag,dict(seed=seed,arm=arm,release=s['time'],actor=actor,time=t0))
    sample['carryStrikes']=sum(u['kind']=='strike' and u.get('action')=='carry' and u.get('player')==actor and t0<=u['time']<=t0+1.2 for u in events)
    output.append(sample)
 return dict(rows=output,digest=digest0,reader=digest(Path(__file__).read_bytes()),frame=digest(js.read_bytes()),program=digest((D/'afterplay.py').read_bytes()),space=digest((D/f'space-{j}.json').read_bytes()))
if __name__=='__main__':
 assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
 assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
 arm=sys.argv[1]
 assert arm in ('base','flip','swap')
 seeds=list(map(int,sys.argv[2:]))
 assert 1<=len(seeds)<=3 and all(seed in SEEDS for seed in seeds)
 for seed in seeds:
    j=rowkey(arm,seed)
    assert not (D/f'after-sim-{j}.json.gz').exists()
    now=time.perf_counter()
    q=pairs(seed,arm)
    print(j,len(q['rows']),Counter(r.get('skip','full') for r in q['rows']),round(time.perf_counter()-now,3),flush=True)
    saved('after-sim-'+j,q)
