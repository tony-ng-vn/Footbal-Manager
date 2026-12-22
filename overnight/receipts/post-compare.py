from afterplay import *
from retention import SEEDS
from statistics import median
from math import dist
import sys
def allpairs():
 obs=[]
 for seed in SEEDS:
    q=read(f'post-boundary-{seed}.json')
    assert q['signature']==digest((D/'post-boundary.mjs').read_bytes())
    assert q['input']==digest((D/f'post-{seed}.json.gz').read_bytes())
    for i,r in enumerate(q['pairs']):
        a,b=r['original'],r['other']
        for key in ('sense','incoming','prefix'):assert a[key]==b[key]
        assert b['gate']==int(r['held'])
        if not r['held']:assert a['stream']==b['stream']
        def what(x):
            relevant=[g for g in x['events'] if not(g.get('player')==r['id']['actor'] and g['kind']=='touch')]
            if not relevant:
                assert x['decision']=='unresolved'
                return 'unresolved'
            e=relevant[0]
            assert x['pivotal']==e
            return (e['player'],e.get('action'),e['kind'],e['time'])
        obs.append(dict(seed=seed,n=i,id=r['id']['actor'],t=r['id']['time'],acted=r['held'],target=b['initial']['action'],
            first=dist(a['first'][:2],b['first'][:2]),dv=dist(a['first'][2:4],b['first'][2:4]),
            r=[u['len'] for u in [a,b]],change=b['len']-a['len'],common=[a['together'],b['together']],
            own=[a['decision'],b['decision']],steps=[a['hold24'],b['hold24']],facts=[what(a),what(b)]))
 assert len(obs)==18
 return obs
if __name__=='__main__':
 obs=allpairs()
 active=[r for r in obs if r['acted']]
 print(len(active),Counter(r['target'] for r in active),Counter(tuple(r['own']) for r in active),Counter(tuple(r['common']) for r in active))
 print('median 50ms and displacement change',median(r['first'] for r in active),median(r['change'] for r in active),sum(r['change']>0 for r in active),[median(r['r'][k] for r in active) for k in [0,1]])
 for r in obs:
    if r['own'][0]!=r['own'][1]:print(r)
 if 'save' in sys.argv:
    with (D/'post-boundaries.json').open('x') as fp:json.dump(obs,fp,indent=1)
