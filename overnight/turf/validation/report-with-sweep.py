"""Compare the already recorded short replay digests and free-flight witnesses."""
import math,json,sys
from pathlib import Path
from collections import Counter
folder = Path(__file__).parent
def rows(path): return [json.loads(r) for r in (folder/path).read_text().splitlines()]
def report(group):
    old=rows('../prefixes-before.jsonl' if group=='dev' else 'prefix-held-before.jsonl')
    new=rows('prefix-dev.jsonl' if group=='dev' else 'prefix-held-after.jsonl')
    trace=rows('trace-'+group+'.jsonl')
    assert len(old)==len(new)==len(trace)==6
    total={'corrected':Counter(),'restored':Counter()}
    print(group,'ordered prefix changes: seed,players,home direction,events,count of changed calls in corrected version,first tick/substep,last contact,flight and remainder ms,initial velocity delta m/s,angular residual rad,first frame,first event ordinal (zero-based)')
    for a,b,r in zip(old,new,trace):
        key=tuple(a.get(k) for k in ('seed','players','homeDirection'))
        assert key==tuple(b.get(k) for k in ('seed','players','homeDirection'))==tuple(r.get(k) for k in ('seed','players','homeDirection'))
        for v in total: total[v].update(r[v])
        f=r['first']
        if a==b:
            print(key,'unchanged')
            continue
        w=f['witness']
        assert f['step']==f['firstChangedFreeStep']
        v=lambda side: list(w[side]['velocity'].values())
        delta=math.dist(v('old'),v('corrected'))
        e=max(abs(f['turnDelta'][i]-(w['corrected']['spin'][k]-w['old']['spin'][k])*w['h']) for i,k in enumerate('xy'))
        if f['matchedTurn']:
            assert e < 1e-14, e
        else:
            sweep=json.loads((folder/'sweep-copy.json').read_text())
            assert (sweep['seed'],6,None)==key and f['step']==sweep['step']
            assert sweep['integratedExactly'] and sweep['positionOnlyRecoveredFullStep'] and sweep['motionOnlyUnchangedFullStep']
            t=sweep['firstChangedContact']
            assert sweep['corrected'][t]['clearance']>0 and sweep['actualContactMs']<sweep['predictedLandingMs']
            assert sweep['positionOnlyRestoredContact']==sweep['original'][t]['fraction']
            assert sweep['motionOnlyContact']==sweep['corrected'][t]['fraction']
            assert sweep['positionOnlyRestoredContact']!=sweep['motionOnlyContact']
            parts=[x-y for x,y in zip(sweep['correctedTurn'],sweep['originalTurn'])]
            assert parts==f['turnDelta']
            print('Single interval residual',e,'rad. Verified exact multi-contact integration instead.')
            e=max(abs(x-y) for x,y in zip(parts,f['turnDelta']))
        print(key, str(a['events'])+'->'+str(b['events']),r['corrected']['changed'],str(f['tick'])+'/'+str(f['substep']), f['last']['player'],f['last']['kind'], round(1000*w['flight'],6),round(1000*w['remainder'],6),'%.7g'%delta,'%.5g'%e,f['frame'],f['event'])
    print('Totals',dict(total['corrected']),dict(total['restored']))
    print('Largest error from independent split',max(r['maxResidual'] for r in trace))
    print('equal hashes',sum(a==b for a,b in zip(old,new)),'of',len(old))
    print('events before, after',sum(r['events'] for r in old),sum(r['events'] for r in new))
if __name__=='__main__': report(sys.argv[1])
