"""Retain all preselected cases and compare their archived ball branch."""
from check import M,D,get,geometry,old
import json,gzip,sys

def archived(name):
    if name in ('base','plans'):
        c=json.loads(gzip.decompress((D/'data'/('9894601-'+name+'.json.gz')).read_bytes()))
        i,r=next((i,r) for i,r in enumerate(c['passes']) if r['eligible'])
        assert r['selection']['label'] in ('open','middle','closing')
        assert not any(a['selection']['label'] in ('open','middle','closing') for a in c['passes'][:i])
        x=get(name)
        for key in ['seed','variant','passer','release','stock','named','old']:
            assert r.get(key)==x.get(key),key
        return r['surface'],r['audit'],dict(setup=c['setup'],selection=r['selection'],passIndex=i,passes=len(c['passes']))
    i=['principal','negative','pressure'].index(name)
    row=old('results/paired')[i]
    assert row['actor']==get(name)['stock']
    return row['r'],row['audit'],dict(transferCut=i)

def compare(name):
    r,report=geometry(name)
    a,u,p=archived(name)
    c=r['conditional']
    for key in ['intervals','end','deltaMs','outcome']:
        assert c.get(key)==a.get(key),(name,key)
    h=c.get('first')
    if h:
        assert all(h[k]==v for k,v in a['first'].items()),(name,'first')
    else:assert not a.get('first')
    broad=r.get('broad')
    if broad:
        assert all(a['pair'].get(k)==v for k,v in broad.items()),(name,'broad')
    else:assert not a.get('pair')
    v=r['audit']
    assert v['launch']==u['launch'] and v['maxError']==u['maxError']==0
    assert v['lastStep']<=u['lastStep'] and v['newTicks']<=u['newTicks']
    if v['newTicks']==u['newTicks']:assert u['decisions']==v['decisions']
    if v['lastStep']==u['lastStep']:assert v==u
    p.update(sourceMatch=True,sameAudit=v==u,priorSteps=u['lastStep'],priorDecisions=u['newTicks'],
             priorFirstFields=len(a.get('first') or {}))
    report['comparison']=p
    if h:
        report['contact']=dict(face=h.get('face'),region=h.get('region'),speed=h.get('speed'),closing=h.get('closing'),
                               support=h.get('support',c.get('support')),closest=h.get('clearance',{}).get('closest'))
    return report
if __name__=='__main__':
    for name in sys.argv[1:]:
        row=compare(name)
        print(json.dumps(row))
