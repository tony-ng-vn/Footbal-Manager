from pathlib import Path
import os, gzip,json, sys,collections
d=Path(os.environ.get('LATER_DATA',Path(os.environ['D'])/'data'))
o=Path(os.environ['O'])
def load(p):
    return json.load((gzip.open(p,'rt') if p.suffix=='.gz' else p.open()))
for name in sys.argv[1:]:
    info=load(d/(name+'.json'))
    cases=[load(d/(str(a['setup']['seed'])+'-'+a['setup']['variant']+'.json.gz')) for a in info['inputs']]
    allrows=[r for c in cases for r in c['passes'] if r.get('surface')]
    rows=[r for r in allrows if r['eligible']]
    def id(r): return str((r['seed'],r['variant'],round(r['release'],5),r['stock']))
    events=[r for r in allrows if (r['surface']['first'] or {}).get('reason')=='entry']
    print(name,'valid material',len(events),'of',len(allrows),'eligible',len(rows))
    for key in ['residualMm','velocityResidual','closingResidual','oneSided','gapMm','lowMm']:
        v=sorted((r['surface']['first'][key],id(r)) for r in events)
        print(key,v[0],v[-1])
    for key in ['closest','otherFoot','body','rival']:
        v=sorted((r['surface']['first']['clearance'][key]['gapMm'],id(r)) for r in events if key in r['surface']['first']['clearance'])
        if v: print('min',key,v[0])
    v=[r for r in rows if r['strict']=='same-teammate']
    for sort in [lambda r:r['old'],lambda r:r['surface']['deltaMs'],lambda r:r['release']]:
        if v: print('earliest',id(min(v,key=sort)))
    print('pair nearby',[(id(r),r['surface']['pair']['parts'],round(min(r['surface']['pair']['distance']),3)) for r in allrows if r['surface'].get('pair') and min(r['surface']['pair']['distance'])<2.1])
    print('arrival given pair',dict(collections.Counter(r['surface']['outcome'] for r in rows if r['surface'].get('pair'))))
    print('max delay',max((r['surface']['deltaMs'],id(r)) for r in events))
    print('strict contacts other anchor',[(id(r),r['surface']['first']['support']['other']['held']) for r in v])
    print('prefix checked',info['support'])
    if name!='fresh':
        old=load(o/'results'/(name+'.json'))
        for key in ['early','occupied','other-first','simultaneous-stock']:
            a=next(((r['seed'],r['variant'],i,r['release'],r['stockTime']) for c in old['cases'] for i,r in enumerate(c['adjacent']) if r['outcome']==key),None)
            print(key,a)
