"""Post-freeze report, evidence integrity and portable research-only patch."""
from seal import *
from pathlib import Path
import sys, tempfile, shutil, difflib, io, csv
from check import rows
from audit import compare
ROOT=HERE.parent
SCRIPTS=ROOT/'recovery'
def assess():
    traces={k:read(OUT/(k+'-trace.json')) for k in GAMES}
    events={k:read(OUT/(k+'-events.json')) for k in GAMES}
    extra={k:read(OUT/(k+'-sensitivity.json')) for k in GAMES}
    assert compare()==events['comparison']['pair']
    assert digest(OUT/'frozen.json')==read(OUT/'roundtrip.json')['frozen']
    for key,g in traces.items():
        sealed=load(key)
        assert g['verified'] and not g['checks']['errors'] and g['identity']['hashes']==events[key]['hashes']
        assert g['identity']['hashes']['frame']==sealed['extra']['frameHash']
        assert g['identity']['samples']==108001 and g['checks']['calls']==108000*22
        assert g['identity']['score']==sealed['summary']['score']
        assert g['identity']['events']==events[key]['clock']['physical']
        assert g['identity']['coachChanges']==len(sealed['changes'])
        checked(HERE/'probe.mjs',g['probe'])
    with snapshot() as w:
        shutil.copyfile(SCRIPTS/'approach.mjs',w/'approach.mjs')
        angle=json.loads(sp.check_output(['node','--single-threaded','approach.mjs'],cwd=w,timeout=4))
    print(angle)
    results={}
    for n,v in traces.items():
        a=v['all'];ev=events[n];sens=extra[n]
        def total(k):return sum(s.get(k,0) for s in ev['sides'])
        results[n]=dict(mode=ev['mode'],seed=ev['seed'],score=ev['score'],events=ev['events'],changes=ev['changes'],
           passStrikes=total('pass'),openPass=total('openPass'),mid=total('midAttempt'),entries=total('entry'),finalThird=total('mateIntoThird'),
           clusters=sens['clusters'],close=[a['within'+str(d)]['choices'] for d in [15,20,25]],
           nearByTruth=a['physicalWithin20']['choices'],central=sens['geometry']['lateralInside']['n'],
           fresh=a['live']['choices'],evaluated=a['live']['considered'],chosen=a['live']['chosen'],commanded=a['live']['commanded'],
           ticks=a['live']['commandTicks'],struck=a['live']['shotStrikes'],restart=a['restart']['chosen'],
           priceChangedAction=sens['geometry']['live']['actionChange'],priceShotChanges=sens['changesToOrFromShoot'],
           liveBox=a['box']['choices'],opponentFirst=sens['strict']['entryShotPlan'],opponentAction=sens['loose']['chose'])
        print(n,results[n])
    i,b,r=map(results.get,('index','comparison','repeat'))
    flags=dict(evaluated90=r['evaluated']>=.9*r['fresh'],atMostOneLive=r['chosen']<=1,noCommand=r['commanded']==0,
       fewer20=r['close'][1]<b['close'][1],fewer15=r['close'][0]<b['close'][0],fewerCentral=r['central']<b['central'],
       atMostIndex20=r['close'][1]<=i['close'][1],atMostIndex15=r['close'][0]<=i['close'][0],atMostIndexCentral=r['central']<=i['central'],
       noRepriceShotChange=not r['priceShotChanges'],noSelectionBeforeOppTouch=r['opponentFirst']==0,
       noSelectionBeforeOppAction=r['opponentAction']==0)
    return dict(summary=results,approach=angle,challenge=flags,freeze=digest(OUT/'frozen.json'))
def verify():
    """Check the saved JSON encoding byte for byte, including ordered arrays."""
    import contextlib
    from check import independent
    from sensitivity import sensitivity
    def encoded(obj):return (json.dumps(obj,indent=1,allow_nan=False)+'\n').encode()
    verified={};typeDiff={}
    for label in GAMES:
        with contextlib.redirect_stdout(io.StringIO()):
            core=independent(label)
            sensitivityResult=sensitivity(label,list(rows(label)))
        saved=read(OUT/(label+'-sensitivity.json'))
        if sensitivityResult!=saved:
            different=[k for k,v in sensitivityResult.items() if v!=saved[k]]
            assert different==['changesToOrFromShoot']
            generated=sensitivityResult[different[0]]
            assert all(type(x) is tuple for x in generated)
            assert [list(x) for x in generated]==saved[different[0]]
            typeDiff[label]=[different[0],len(generated)]
        for f,data in [('checks',core),('sensitivity',sensitivityResult)]:
            path=OUT/(label+'-'+f+'.json')
            assert encoded(data)==path.read_bytes(),path.name
            verified[path.name]=digest(path)
        if label=='comparison':
            # A one-tick corruption must still fail after serialization.
            wrong=json.loads(encoded(sensitivityResult));wrong['changesToOrFromShoot'][0][0]+=1
            assert encoded(wrong)!=(OUT/'comparison-sensitivity.json').read_bytes()
    assert typeDiff=={'comparison':['changesToOrFromShoot',1]}
    with contextlib.redirect_stdout(io.StringIO()):summary=assess()
    assert encoded(summary)==(OUT/'findings.json').read_bytes()
    print('Verified six complete JSON reports and findings byte for byte. Type-only mismatch:',typeDiff)
    return dict(verified=verified,findings=digest(OUT/'findings.json'),tupleVersusList=typeDiff,alteredTickRejected=True)
if __name__=='__main__':
    preflight()
    if sys.argv[1]=='assess':save('findings.json',assess())
    elif sys.argv[1]=='verify':
        report=verify()
        if (OUT/'verified.json').exists():assert read(OUT/'verified.json')==report
        else:save('verified.json',report)
    else:raise SystemExit('unknown operation')
