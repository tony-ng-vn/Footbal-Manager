"""Run a separate arithmetic check of every accepted independent event."""
from pathlib import Path
from collections import Counter
import os,json,sys,hashlib,importlib.util
import tally,details
O=Path(__file__).resolve().parent
folder=Path(sys.argv[1])
proof=hashlib.sha256((O/'freeze.json').read_bytes()).hexdigest()
groups=json.loads((O/'freeze.json').read_text())['groups']
spec=importlib.util.spec_from_file_location('checks',O/'ordered-audit.py')
a=importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
labels=set()
directions=Counter()
ids=set()
failures=[]
records=0
examples=[]
for group,(first,length) in groups.items():
    stored=tally.read(folder/(group+'.json.gz'))
    assert stored['proof']==proof
    expected=[(n,side) for n in range(first,first+length) for side in ('Right','Left')]
    assert [(x['key'],x['side']) for x in stored['rows']]==expected
    for x in stored['rows']:
        ids.add(x['key'])
        for arm,r in x['arms'].items():
            records+=1
            key=[x['key'],x['side'],arm]
            status=r['now']
            if status.get('stop'):
                assert not status['clean'] and not any(status.get(k,{}).get('credit') for k in ['A','B'])
                failures.append([key,status['stop']])
            previous=-1.
            hits=[]
            for i,e in enumerate(r['events']):
                assert previous<e['time']
                previous=e['time']
                if e['fault']:
                    assert e['outgoing'] is None and status['stop']['time']==previous and i==len(r['events'])-1
                    a.count['fault']+=1
                    continue
                a.check('clock',e['time']-(e['k']+e['fraction'])*a.T)
                # The bracket exporter read person.id instead of person.config.id.
                # Recover only the omitted labels from the frozen arm definition.
                spec=x['spec']
                home=spec['a']['id'] if 'a' in spec else 'home-8'
                away=spec['b']['id'] if 'b' in spec else None
                actors=[away] if arm=='aloneB' else [home,away] if arm in ['stride','active','fixed'] and away else [home]
                frames=r['brackets'][str(e['k'])]
                assert all(actors)
                for frame in frames:
                    for player,name in zip(frame['poses'],actors,strict=True):
                        assert player.get('id',name)==name
                        player['id']=name
                pts=a.markers({'frames':frames},0)
                dt=a.T*e['fraction']
                end=min((e['k']+1)*a.T,status['stop']['time'] if status.get('stop') else 3.,
                        r['events'][i+1]['time'] if i+1<len(r['events']) else 3.)
                v=a.contact(e,pts,dt,min(end-e['time'],a.T-dt))
                if v:hits.append(v)
            assert len(hits)==len(status['hits'])
            for h,k in zip(hits,status['hits']):
                assert h['t']==k['time'] and h['name'].endswith('/'+k['side']+'/'+k['part'])
            p=r.get('physical')
            if p:
                common=status['clean'] and r['old']['clean']
                for prefix in ['all','common' if common else 'other']:
                    for field,flag in [('matched',True),('angle',p['deg']>1),('rawAngle',p['rawDeg']>1),
                      ('loss',p['post'] and not p['candidate']),('gain',not p['post'] and p['candidate']),
                      ('directLoss',p['raw'] and not p['candidate'])]:
                        directions[prefix+' '+field]+=int(flag)
            if r['d']['decision'] or not r['check']['motion'] or r['d']['switch'] or not r['check']['preBall'] or r['check']['preDecision']:
                examples.append([key,r['check'],r['d']])
assert len(ids)==96 and records==768
receipt=dict(records=records,draws=len(ids),proof=proof,events=a.count,worst=a.worst,
    changes=examples,failures=failures,directions=directions)
print('independent',records,'draws',len(ids),'counts',dict(a.count),'changes',len(examples),'cuts',len(failures))
print('errors',{k:v for k,v in a.worst.items() if k in ['allWork','momentum','spinMomentum','hitDistance','freeSign','immediateSign','oneNsDerivative']})
print('directions',dict(directions))
with (folder/'arithmetic.json').open('x') as f:json.dump(receipt,f,indent=1)
tally.make(folder,list(groups),folder/'summary.json')
details.detailed(folder,['solo','pair','angle'])
