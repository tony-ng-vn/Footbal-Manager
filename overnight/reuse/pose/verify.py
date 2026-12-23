"""Read aggregate files and cross-check provenance and count conservation independently."""
from pathlib import Path
import json,hashlib,math,re
out=Path(__file__).resolve().parent
base=out.parents[1]
load=lambda file:json.loads(file.read_text())
sha=lambda file:hashlib.sha256(file.read_bytes()).hexdigest()
assert sha(out/'pose.patch')=='6bb2313d0d7af82eeb9bd8966486ec91f152000ff52a10654f46ab045ee733a2'
for line in (out/'frozen.sha256').read_text().splitlines():
    h,path=line.split('  ')
    assert sha(Path(path))==h
sample=base/'receipts/sample_1925299_phase406.jsonl.gz'
native=load(base/'receipts/pose-input.json')
source=base/'candidate/episodes.json'
cases=load(source)
labels=[('stock',0,'original'),('joint',0,'joint'),('reversed',2,'original'),('exchanged',3,'original')]
def sumcounts(data):
    assert data['starts']==sum(v for k,v in data.items() if k!='starts')
def check(data):
    if isinstance(data,dict):
        assert not set(data).intersection({'frame','name','player','player_id','player_data','joints','timestamp','xy','xyz','id','track','roster','beliefs','ball_data'})
        if 'gameMinusReference' in data:
            n=data['reference']['n']
            assert n==data['game']['n']==data['gameMinusReference']['n']==sum(data[k] for k in ['smaller','larger','equal'])
            assert max(data['tracks'])<=n
            assert (data['medianSpeedError'] is None) if n==0 else (data['medianSpeedError'] <= .200001)
            if 'commonCentres' in data:
                assert 0<=data['retainedCentres']<=data['commonCentres']<=data['centres']
                assert all(sum(x.values())<=data['centres'] for x in data['losses'])
        if 'p10' in data:
            assert data['p10']<=data['median']<=data['p90'] if data['n'] else data['median'] is data['p10'] is data['p90'] is None
        if 'signalLost' in data:
            assert data['windows']==sum(data[k] for k in ['signalLost','noSwitch','incomplete','full'])
        if 'reasons' in data:
            assert sum(data['reasons'].values())==data['n']
        if 'unmatched' in data:
            assert data['unmatched']==[data['reference']-data['matched'],data['game']-data['matched']]
            if data['matched']:
                assert data['overlap']['overlap']==1 and data['maxDifference']<=.200001
                assert all(r[1]==r[2] for r in data['overlap']['rows'])
        if 'gainDeg' in data:
            assert data['common']==data['closer']+data['farther']+data['tied']
            assert data['closerThroughout']<=data['closer'] and data['fartherThroughout']<=data['farther']
        for value in data.values():check(value)
    elif isinstance(data,list):
        for value in data:check(value)
    elif isinstance(data,str):
        assert re.fullmatch('[0-9a-f]{40}|[0-9a-f]{64}',data) or data in {
            'original','joint','v24.13.0','0.187.0','reference','reverse','swap plans','SkillCorner','game','lowerMps'},data
    elif data is not None:assert math.isfinite(data)
for label,index,version in labels:
    file=out/(label+'.json')
    d=load(file)
    check(d)
    g=d['game']
    c=cases['cases'][index]
    expected=c[version]
    receipt='stock01' if version=='original' else 'joint01'
    audit=load(base/('candidate/match-prefix-'+receipt+'.json'))
    approved=audit['data']['proof'][index]
    assert audit['data']['input']==sha(source)
    assert g['patch']==audit['patch']
    if version=='joint':assert g['patch']==sha(base/'Joint.patch')
    assert g['base']==cases['base'] and g['node']==cases['node'] and g['version']==version
    for key in ['seed','seconds','variation']:
        assert g[key]==c['input'][key]==approved[key]
    for key in ['eventHash','streamHash','frameHash']:
        assert g[key]==expected[key]==approved[key]
    assert g['replayHash']==expected['replayHash']
    assert g['events']==len(expected['events'])==approved['events']
    assert g['frames']==401==approved['n'] and g['samples']==g['frames']*22
    assert g['reverseCloseChecks']==242
    r=d['reference']
    assert r['credit']=='SkillCorner' and r['digest']==sha(sample)
    for key,src in [('poses','rows_with_joints'),('points','valid_joints'),('tracks','players_with_a_pose'),('frames','time_samples'),('seconds','elapsed')]:
        assert r[key]==native[src]
    for k,v in r['p90RadiusCm'].items():assert v['median']==native['median_of_supplied_p90_cm'][k]
    for side in ['reference','game']:
        support=d['support'][side]
        assert support['slots']==support['missing']+support['available']
        assert support['available']==support['chordCensored']+support['speed']['n']
        sumcounts(support['quiet'])
        sumcounts(d['brief'][side])
        sumcounts(d['turns'][side]['counts'])
    for name in ['brief','quiet']:
        top=d[name]
        n=d['speedMatched' if name=='quiet' else 'brief']
        n=(n if name=='quiet' else n['speedMatched'])['matched']
        for v in top['angles'].values():assert n==v['reference']['n']+v['droppedPairs']
        for k in ['byAxis','byDirection','bySpeed']:
            s=top['directions'][k]
            assert s['total']['pairs']==sum(part['pairs'] for part in s['parts'].values())
        assert top['directions']['bySpeed']['total']['pairs']==n
        if version=='original':assert d['ablation'][name]['common']+d['ablation'][name]['lost']==top['angles']['shoulder']['reference']['n']
    for focus in [d['approach'],d['brief']['approach']]:
        if focus['eligible']:
            event=expected['events'][focus['ordinal']]
            assert abs(event['time']-focus['eventSeconds'])<1e-6 and event['decisionTick']==focus['decisionTick']
            assert 0<=focus['lastCentre']+4<=event['decisionTick']
            sumcounts(focus['support'])
    if label in ('stock','joint'):
        repeat=out/(label+'-repeat.json')
        assert file.read_bytes()==repeat.read_bytes()
        previous=load(out/('r12.json' if label=='stock' else 'r10.json'))
        assert previous['game']==g
        for horizon in ['brief','quiet']:
            for metric in ['shoulder','pelvis','twist']:
                assert previous[horizon]['angles'][metric]['gameMinusReference']==d[horizon]['angles'][metric]['gameMinusReference']
    print(label,g['seed'],g['events'],sha(file),'OK')
print('Verified frozen tools, exact approved game hashes, anonymous numeric summaries, sample totals and support accounting, and both fresh-process repeats.')
