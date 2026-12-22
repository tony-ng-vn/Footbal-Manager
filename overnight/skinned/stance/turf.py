"""Attribute saved 3 mm material-motion chords to the saved lowest *mesh* heights."""
from pathlib import Path
import csv,json,math
out=Path(__file__).resolve().parent
raw=json.loads((out/'stride.json').read_text())
result={'digest':raw['digest'],'units':'mm','endpointNumericalToleranceMm':0.01,'materialBandMm':3,
        'meaning':'Two sampled elevations only. No load observations. No omitted chords.', 'records':{}}
def spans(frames):
    groups=[]
    for k in frames:
        if groups and groups[-1][1]==k-1: groups[-1][1]=k
        else: groups.append([k,k])
    return groups
for side,row in raw['records'].items():
    evidence=result['records'][side]={}
    with (out/('anchor-'+side+'.csv')).open() as f:
        table={int(t['k']):t for t in csv.DictReader(f) if t['opposite']=='true'}
    for mode,v in row['variants'].items():
        p=v['p']
        assert [p['start'],p['end']]==[75,106]
        points=p['points']
        floors={q['step']:q['floorMm'] for q in points}
        surfaces='stockFloor' if mode=='original' else 'newFloor'
        assert all(math.isclose(floors[k],float(table[k][surfaces]),abs_tol=1e-7) for k in floors)
        for q in points:
            assert abs(q['floorMm']-q['markerClearanceMm'])<.0001
        chords={c['end']:c['3'][0] for c in p['chords']}
        assert len(floors)==32 and len(chords)==31
        answer=evidence[mode]={}
        for threshold in [.01,.1,1,3]:
            good=[k for k,z in floors.items() if abs(z)<=threshold]
            ends=[k for k in chords if k in good and k-1 in good]
            chosen=sum(chords[k] for k in ends)
            post=sum(chords[k] for k in ends if k>92)
            remainder=sum(chords[k] for k in chords if k not in ends)
            assert abs(chosen+remainder-p['stats']['3']['distanceMm'])<1e-7
            answer[str(threshold)]=dict(samples=len(good),uncoveredSamples=32-len(good),intervals=spans(good),
                chords=len(ends),originalBandLowerMm=chosen,post92Mm=post,otherChordsMm=remainder)
            print(side,mode,threshold,spans(good),len(ends),*[round(x,5) for x in [chosen,post,remainder]])
        answer['samples']=[dict(step=k,skinMinMm=floors[k],clearanceMm=q['markerClearanceMm'],
            rearProxyMm=q['rearMm'],forefootProxyMm=q['forefootMm'],chordFromPreviousMm=chords.get(k))
            for q in points for k in [q['step']]]
        print('After 92, actual elevations',[(k,round(v,4)) for k,v in floors.items() if k>=92 and v>.01])
        print('Rolling split',spans([q['step'] for q in points if q['rearMm']>q['forefootMm']]))
assert len(result['records'])==2
target=out/'turf.json'
data=json.dumps(result,indent=2)+'\n'
if target.exists():
    assert target.read_text()==data
else:
    target.write_text(data)
