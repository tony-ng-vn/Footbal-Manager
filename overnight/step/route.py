"""Compare each launch to pre-existing (receiver-only) historical route samples."""
from verify import s, read, evidence, write
from math import hypot
import gzip, json
history=json.loads(gzip.decompress((s/'inputs/original.json.gz').read_bytes()))
rows=[]
for key in read('freeze')['cases']:
    p=evidence('panel-'+key)
    u=p['input']
    r=next(v for v in p['methods'] if v['mode']=='retry')
    a=next(v for v in r['launches'] if v['actor']==u['actor'])
    original=next(v for v in history['refs'] if v['seed']==u['seed'])
    routes=[v for v in original['routes'] if v['actor']==u['actor'] and v['passer']==u['passer']]
    samples=[]
    for q in ['prior','tick']:
        index=a[q]
        candidates=[t for v in routes for t in v['route'] if t[0]==index]
        if not candidates:
            print(key,index,'not recorded in the earlier route')
            samples.append(None)
            continue
        assert all(t==candidates[0] for t in candidates)
        row=candidates[0]
        assert row[10]==0
        assert row[11:13]==a['previous' if q=='prior' else 'current']
        if q=='tick': assert row[1]=='receive'
        assert index/20<u['old']
        samples.append(dict(tick=index,action=row[1],actorXY=row[2:4],ballXY=row[11:13]))
    error=None
    if all(samples):
        a0,a1=samples
        dt=(a1['tick']-a0['tick'])/20
        vel=[(b-a)/dt for a,b in zip(a0['ballXY'],a1['ballXY'])]
        error=hypot(*(b-a for b,a in zip(vel,a['reported'])))
        assert error<1e-10
    print(key,[q and q['tick'] for q in samples],'velocity error',error)
    rows.append(dict(key=key,actor=u['actor'],sourceSeed=u['seed'],samples=samples,velocityError=error))
write('results/route.json',(json.dumps(rows,indent=2)+'\n').encode())
