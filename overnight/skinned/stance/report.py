"""Collate the already measured records and assert cross-file agreement. No pose generation."""
from pathlib import Path
from hashlib import sha256
from urllib.parse import parse_qs,urlsplit
import json,csv,math,io,gzip
root=Path(__file__).resolve().parent
def read(n):
    return json.loads((root/(n+'.json')).read_bytes())
def save(n,text):
    p=root/n
    if p.exists():
        assert p.read_bytes()==text.encode(),n
    else:
        p.write_bytes(text.encode())
def near(a,b,eps=1e-7):
    assert math.isfinite(a) and math.isfinite(b) and abs(a-b)<=eps,(a,b)
raw=(root/'inputs'/'traces.json.gz').read_bytes()
digest=sha256(raw).hexdigest()
data=json.loads(gzip.decompress(raw))
for n in ['stride','roll','turf','events','stride-challenge','contact-witness','collision','offline','anchors']:
    assert read(n)['digest']==digest
offline=read('offline')
assert not offline['browser']
assert offline['html']==sha256((root/'Support study.html').read_bytes()).hexdigest()
assert offline['motion']==sha256((root/'inputs/actions.bin').read_bytes()).hexdigest()
routes=read('events')['routes']
assert len(routes)==len({e['suffix'] for e in routes})==28
summary=dict(recommendation='Keep as diagnostic only. Reject as a contact-faithful replacement.',
    scope='Two-foot recording, fixed poses, no match, no GPU or browser.',motion=offline['motion'],
    trace=digest,html=offline['html'],clockHz=120,groundForce=None,
    limits='Horizontal material chord distances. The 0.01 mm comparison covers 76..96 only.',
    warningMss=130,swings={})
csvtext=io.StringIO()
writer=csv.writer(csvtext,lineterminator='\n')
cols=['swing','support','step','seconds','sameAnchor','blendKick','clearanceMm','anchorXmm','anchorZmm']
fields=['rearMinMm','middleMinMm','frontMinMm','lowestSkinMm','within0.01mm','within3mm',
        'toeErrorMm','heelErrorMm','baseErrorMm','chordLower3mm','chordUpper3mm']
writer.writerow(cols+[m+'_'+f for m in ['original','stride'] for f in fields])
for side,run in data['sides'].items():
    s='Right' if side=='Left' else 'Left'
    paths=read('stride')['records'][side]['variants']
    rates=read('stride-challenge')['records'][side]
    roll=read('roll')['records'][side]
    with (root/('anchor-'+side+'.csv')).open() as f:
        allrows=list(csv.DictReader(f))
    assert len(allrows)==162
    anchors={int(row['k']):row for row in allrows if row['side']==s and row['start']=='75'}
    ref=run['cases']['reference']
    assert ref['metrics']['exitBrake']>130 and len(anchors)==32
    outcome=summary['swings'][side]=dict(support=s,exitBrakeMss=ref['metrics']['exitBrake'],
        launchStep=ref['input']['launch']*6,poses={},events=[])
    assert outcome['launchStep']==24
    for mode,v in paths.items():
        p=v['p']
        assert p['samples']==p['covered']==32 and p['side']==s
        assert p['anchor']==roll[mode]['anchor']['anchor']
        assert p['common']==(8 if mode=='original' else 0)
        assert (p['bestMm'] is None)==(mode=='stride')
        ch=rates[mode][0]
        near(sum(ch['bounds']),p['stats']['3']['distanceMm'])
        near(sum(ch['upperMm']),ch['capMm'])
        for q in roll[mode]['probes']:
            assert (q['start'],q['end'])==(76,96)
            assert q['missing']==11*q['hz']//120
            assert q['upperMm']<1 if mode=='stride' else q['lowerMm']>10
        outcome['poses'][mode]=dict(fixedAnchor75to106=p['anchor'],covered3mm=p['covered'],commonLowVertices=p['common'],
            bestCommonBoxMm=p['bestMm'],full3mmBandTravelMm=[p['stats']['3']['distanceMm'],ch['capMm']],
            at91to92Mm=v['ranges']['impact']['stats']['3']['distanceMm'],after92Mm=v['ranges']['after']['stats']['3']['distanceMm'],
            numericalFloor=roll[mode]['probes'],supportToePeakMm=p['errors']['toeMm']['value'],
            supportHeelPeakMm=p['errors']['heelMm']['value'],supportToeAtImpactMm=v['e']['support']['toeMm'],
            supportHeelAtImpactMm=v['e']['support']['heelMm'])
    for k in range(75,109):
        j=k-75
        first=roll['original']['table'][j]
        f=run['frames'][k]
        values=[side,s,k,k/120,first['sameAnchor'],f['weights']['Kick'],first['clearanceMm']]
        values+=[anchors[k]['anchorX'],anchors[k]['anchorZ']] if k<=106 else [None,None]
        for mode in ['original','stride']:
            r=roll[mode]['table'][j]
            assert r['k']==k and r['sameAnchor']==(k<=106)
            near(r['lowMm'],first['lowMm'],.0001)
            vals=[r[g]['minMm'] for g in ['rear','middle','front']]
            near(min(vals),r['lowMm'])
            vals.extend([r['lowMm'],abs(r['lowMm'])<=.01,abs(r['lowMm'])<=3])
            if k<=106:
                row=paths[mode]['p']['points'][j]
                near(row['floorMm'],r['lowMm'])
                vals+=[row['toeMm'],row['heelMm'],row['unrolledMm']]
                vals+=[rates[mode][0][name][j-1] if j else None for name in ['bounds','upperMm']]
            else: vals.extend([None]*5)
            values.extend(vals)
        assert len(values)==len(cols)+len(fields)*2
        writer.writerow(values)
    for record in read('contact-witness')['records']:
        if record['swing']!=side: continue
        name=record['delivery']
        k=record['step']
        saved={'case':name,'step':k,'seconds':k/120,'signedSkinGapMm':{}}
        for mode in ['original','stride']:
            e,=[e for e in routes if (e['name'],e['side'],e['mode'],e['step'])==(name,side,mode,k)]
            u=urlsplit(e['suffix'])
            assert parse_qs(u.query)['pose']==[mode]
            params=parse_qs(u.fragment)
            assert params['side']==[side] and float(params['step'][0])==k
            pose=record['poses'][mode]
            near(e['seconds'],k/120)
            near(e['bootOnBallMm'],pose['gapMm'])
            near(e['markerErrorMm'],1000*math.dist(pose['keys'][1]['marker'],pose['keys'][1]['target']))
            saved['signedSkinGapMm'][mode]=e['bootOnBallMm']
            saved.update(part=e['part'],physicalSide=e['physicalSide'],centreM=e['centre'],sphereGapMm=e['modelGapMm'])
        gaps=saved['signedSkinGapMm']
        if name=='otherLane':
            assert gaps['original']< -10 and gaps['stride']>10 and e['physicalSide']==s
        else:
            near(gaps['original'],gaps['stride'])
        if name=='wide': assert gaps['stride']>800 and not run['cases'][name]['hits']
        if name=='reference': assert gaps['stride']<0 and saved['physicalSide']==side
        outcome['events'].append(saved)
    assert len(outcome['events'])==7
    outcome['events'].sort(key=lambda r:r['step'])
    for mode in ['original','stride']:
        q=outcome['poses'][mode]
        print(side,mode,'anchor limits',q['full3mmBandTravelMm'],'plane limits',q['numericalFloor'][0]['lowerMm'],q['numericalFloor'][0]['upperMm'])
pressure=read('pressure')
paths=list(pressure['paths'].values())
clips=list(pressure['clips'].values())
changed=[c for p in paths for c in p['changes']]
hits=[h for c in clips for h in c['hits']]
assert len(paths)==18 and len(changed)==10 and len(hits)==22 and len(clips)==16
assert all(c['after']['bound']<c['before']['bound'] and c['after']['coverage']>=c['before']['coverage'] for c in changed)
assert not any(h['lost'] or h['newOverlap'] for h in hits)
assert sum(h['after']['surface'][h['side']]['gapMm']>0 for h in hits)==11
summary['pressure']=dict(digest=pressure['digest'],clips=len(clips),uniquePaths=len(paths),affected=len(changed),
    clipped=sum(c['clipped'] for c in changed),measurements=pressure['verificationCount'],impulses=len(hits),
    existingPositiveGaps=11,excluded=sum(c['excluded'] for c in clips),
    coverage=[sum(c[m]['coverage'] for c in changed) for m in ['before','after']],outOf=sum(c['after']['samples'] for c in changed))
save('summary.json',json.dumps(summary,indent=2)+'\n')
save('stance-window.csv',csvtext.getvalue())
print('Verified 28 event routes against their saved face witnesses, 68 paired sample rows and 18 distinct pressure paths.')
