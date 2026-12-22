"""Check the coverage clock, exact witness and relation to independent data."""
import gzip, hashlib, json, os, sys, math
from pathlib import Path
M=Path(__file__).resolve().parent
D=M.parent/'transfer/later'
sys.path.insert(0,str(Path('research/phase1/mesh').resolve()))
from proof import classify, intersection
from fractions import Fraction as F
def get(name):
    return json.loads((M/(name+'.json')).read_bytes())
def old(name):
    return json.loads((D/(name+'.json')).read_bytes())
def same(a,b):
    for k,v in a.items():
        assert v==b[k],(k,v,b.get(k))
def compact_hash(obj):
    return hashlib.sha256(json.dumps(obj,separators=(',',':')).encode()).hexdigest()
def geometry(name):
    r=get(name)
    claimed=classify(r)
    assert claimed==get(name+'-proof')
    cov=r['coverage']
    inp=r['input']
    c=r['conditional']
    s=r['strict']
    a=r['audit']
    assert a['launch'] and a['compared']>0 and a['maxError']==0
    assert len(cov['ids'])==len(set(cov['ids']))==22
    assert cov['vertices']==13451 and cov['faces']==25836 and cov['scale']==2**22
    rows=cov['timeline']
    parts=inp['parts']
    assert len(rows)==cov['segments']==parts*c['intervals']+cov['bridges']
    assert cov['bridges']==c['intervals']-1==sum(v[3] for v in rows)
    assert cov['poses']['poses']==(parts+1)*c['intervals']*22
    assert cov['total']==len(rows)*231==sum(cov['counts'].values())
    assert cov['total']-sum(v[5] for v in rows)==cov['counts']['box']
    assert sum(v[6] for v in rows)==cov['counts']['unresolved']
    keys={(v['i'],v['j']):v for v in cov['near']}
    assert sum(v['segments']-v['boxes'] for v in keys.values())==sum(v[5] for v in rows)
    all_pairs=[]
    for i,left in enumerate(cov['ids']):
        for j,right in enumerate(cov['ids'][:i]):
            pair=dict(i=i,j=j,ids=[left,right],segments=len(rows),boxes=len(rows))
            if (i,j) in keys:
                pair['boxes']=keys[i,j]['boxes']
                assert pair==keys[i,j]
            all_pairs.append(pair)
    assert len(all_pairs)==231 and compact_hash(all_pairs)==cov['coverageHash']
    previous=None
    for z,(k,l,h,bridge,n,wide,unsafe) in enumerate(rows):
        assert 0<=l<=h<=1 and n==231 and 0<=unsafe<=wide<=231
        if previous is None:
            assert (k+l)/120==r['release']
        else:
            assert k+l==previous,(z,previous,k,l)
        if bridge:
            assert l==h
        assert bool(bridge)==(z%(parts+1)==parts)
        previous=k+h
    assert previous/120==c['end']['at']
    assert c['end']['k']==rows[-1][0] and c['end']['fraction']==rows[-1][2]
    if c.get('first'):
        h=c['first']
        assert h['time']==c['end']['at']
        if 'incident' in h:assert h['incident']==c['end']['ball']
    risk=s.get('risk')
    if risk:
        assert s['outcome']=='unresolved'
        z=risk['segment']
        assert not any(row[6] for row in rows[:z])
        assert rows[z][:4]==[risk['k'],risk['lo'],risk['hi'],int(risk['join'])]
        assert s['time']==risk['from']<=risk['to']<=c['end']['at']
        assert sum(v[5] for v in rows[z+1:])==cov['counts']['conditionalBoxOverlap']
        assert all(t['from']>=risk['from'] for t in s['otherRisksInSegment'])
        if 'witness' in risk:
            for key in ['left','right']:
                assert [w['face'] for w in risk['witness'][key]]==risk['detail']['faces']
        if claimed['result']=='crossing':
            assert not claimed['otherPossiblePairs']
            assert abs(claimed['lower']-risk['from'])<=1e-14
            assert claimed['upper']<(c['end']['at']-2e-6)
            assert claimed['ids']==risk['ids']
            assert intersection(risk['witness'],F(claimed['localFraction']))==claimed['witness']
        cleared=z
    else:
        assert cov['counts']['conditionalBoxOverlap']==cov['counts']['unresolved']==0
        assert s['time']==c['end']['at']
        assert claimed['result']=='pair-clear'
        cleared=len(rows)
    h=c.get('first') or {}
    report=dict(case=name,seed=r['seed'],variant=r['variant'],passer=r['passer'],named=r.get('named'),stock=r['stock'],
                 release=r['release'],old=r['old'],ballEnd=c['end']['at'],ballOutcome=c['outcome'],player=h.get('player'),
                 side=h.get('side'),swatches=h.get('swatches'),broadTime=(r.get('broad') or {}).get('time'),
                 priorFullSegments=cleared,priorFullPairs=cleared*231,pairsExamined=cov['total'],strict=s['time'],
                 clearFromReleaseMs=1000*(s['time']-r['release']),closestRootExcess=cov['leastRoot']['excess'],
                 proof=claimed['result'],audit=a)
    if risk:
        report['ids']=risk['ids']
        report['leafEnd']=risk['to']
        report['segment']=risk['segment']
        report['rootThroughSegment']=cov['strictRoot']['excess']
        report['supportedOnSegment']=[[v['id'],side] for v in risk['support'] for side in ('left','right') if v[side]['held']]
    if 'upper' in claimed: report.update(upper=claimed['upper'],beforeBallStopMs=claimed['beforeBallStopMs'])
    return r,report
def focus(name):
    r,report=geometry(name)
    orig=get('baseline')
    c=r['conditional']
    assert (r['seed'],r['passer'],r['named'],r['stock'])==(2201,'away-11','away-6','away-6')
    assert orig['release']==r['release'] and orig['old']==r['old']
    assert r['audit']==orig['audit']
    same(r['broad'],orig['conditional']['pair'])
    assert r['broad']['time']==orig['strict']['first']['time']==r['release']
    assert orig['conditional']['pair']['intersection'] is None
    assert c['outcome']=='body' and c['first']['swatches']==['socks'] and c['first']['player']=='away-6'
    assert c['first']['face']==19590
    assert not any(v['held'] for v in c['support'].values())
    if name=='principal':
        reference=get('columns')
        assert c==reference['conditional']
        assert c['first']==orig['conditional']['first'] and c['end']==orig['conditional']['end']
        for field in ['vertexHash','coverageHash','near','leastRoot']:
            assert r['coverage'][field]==reference['coverage'][field]==get('initial-sweep')['coverage'][field]
        assert r['coverage']['total']==81543
    else:
        assert abs(c['end']['at']-orig['conditional']['end']['at'])<2e-6
        assert r['input']['refineBall'] and r['input']['parts']==4
    risk=r['strict']['risk']
    proof=classify(r)
    n=r['input']['parts']
    item=next(v for v in get('brackets') if v['parts']==n)
    assert risk['ids']==['away-11','home-7'] and risk['k']==637
    for u,v in zip(get('near-pose')['first']['support'],risk['support'],strict=True):same(u,v)
    assert proof['result']=='crossing' and proof['faces']==item['faces']==[22003,22349]
    assert [proof['lower'],proof['upper']]==[item['fromSec'],item['toSec']]
    assert proof['witness']['point']==item['hit']['point']
    assert proof['localFraction']==item['localFraction']
    assert r['coverage']['leastRoot']['excess']>0
    assert risk['segment']==72*(n+1)+int(.52*n)
    return report
if __name__=='__main__':
    for name in sys.argv[1:]:
        v=focus(name) if name in ('principal','refined') else geometry(name)[1]
        print(json.dumps(v))
