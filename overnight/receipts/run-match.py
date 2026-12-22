from runline import *
from tempo import sim,Tape,SEEDS,xy
from arrival import assess
import subprocess,sys,gzip,statistics,math,hashlib
def cuelog(seed,arm):
    suffix='' if arm=='base' else '-'+arm
    key='sim'+str(seed)+suffix
    src=json.loads((D/f'arrival-{key}.json').read_text())
    rows={r['when']:r for r in src['readings'] if 'invalid' not in assess(r)}
    assert len(rows)==src['counts']['main']['used']
    events=[e for e in Tape().events(seed,arm) if e['time']<=300+1e-9]
    es={(e['player'],e['time']):e for e in events if e['kind'] in ('touch','strike')}
    readings=[]
    for r in sim(events)[0]:
        if r['when'] not in rows:continue
        f=rows[r['when']]
        assert r['actor']==f['actor']
        a,b=es[r['passer'],r['at']],es[r['actor'],r['when']]
        readings.append(dict(actor=r['actor'],passer=r['passer'],time=r['when'],release=r['at'],k=a['decisionTick'],e=b['decisionTick'],
               start=xy(a),end=xy(b)))
    assert len(rows)==len(readings)
    raw=subprocess.run(['node','--single-threaded',str(D/'run-cues.mjs')],input=json.dumps(dict(seed=seed,seconds=300,arm=arm,events=events,reads=readings)),text=True,capture_output=True)
    if raw.returncode: print(raw.stderr[:649]);raise SystemExit(2)
    j=json.loads(raw.stdout)
    assert j['digest']==src['audit']['match']['prefix']
    return j,rows
def metrics(cues,rows):
    result=dict(event=[],observed=[]);trunc=Counter();extra=[]
    for r in cues['reads']:
        s=r['launch']
        past=rows[r['time']]
        route=r['route']
        assert past['p'][0]==r['receiverEnd']
        assert past['p'][12]==route[-13][2:4] and past['p'][4]==route[-5][2:4]
        if r['dead']:trunc['dead']+=1;continue
        a,b=complex(*r['start']),complex(*r['end'])
        d=(b-a)/abs(b-a)
        args=[complex(*route[i][2:4]) for i in (0,8,-13,-5)]
        em=measure(a,b,*args)
        tm=measure(complex(*s['ball']),complex(*r['ballEnd']),*args)
        assert math.dist(s['receiver'],route[8][2:4])<1e-8
        for k,x in [('event',em),('observed',tm)]:
            x.update(time=r['time'])
            result[k].append(x)
        launch=complex(*s['receiver']);aim=complex(*s['aim'])
        v=dict(time=r['time'],release=r['release'],actor=r['actor'],passer=r['passer'],g=r['k'],e=r['e'],
             named=s['named'],same=s['named']==r['actor'],aimLead=dot(aim-launch,d),
             hitLead=em['lead'],start=em['start'],end=em['end'],speed=em['initial'],chosen=s['chosen'],
             delay=r['release']-s['chosen']/20 if s.get('chosen') is not None else None,
             age=s['seen'][2] if s['seen'] else None,choice=s['requestCaptured'])
        extra.append(v)
    return dict(summary=extra,truncated=dict(trunc),**{k:compare(v) for k,v in result.items()})
def execute(seed,arm):
    suffix='' if arm=='base' else '-'+arm;key='sim'+str(seed)+suffix
    dest=D/f'run-cues{seed}{suffix}.json.gz'
    assert not dest.exists() and not (D/f'run-{key}.json').exists()
    cues,rows=cuelog(seed,arm)
    res=metrics(cues,rows)
    raw=gzip.compress(json.dumps(cues,separators=(',',':')).encode(),mtime=0)
    dest.open('xb').write(raw)
    res['sha256']=hashlib.sha256(raw).hexdigest()
    save(key,res)
if __name__=='__main__':
    assert subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()=='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
    assert not subprocess.check_output(['git','diff','--name-only','HEAD','--','src'])
    seed=int(sys.argv[1]);assert seed in SEEDS
    execute(seed,sys.argv[2] if len(sys.argv)>2 else 'base')
