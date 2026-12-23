"""Recompute saved facts from the artifact files and verify the controls."""
import json, math, datetime, os, sys, hashlib
from pathlib import Path
from independent import compare
from check import M,D,get,focus,geometry,old
from exact import verify
from proof import classify
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
p=get('patch-proof')
freeze=get('freeze')
when=datetime.datetime.fromisoformat(freeze['utc'])
for path,info in p['patches'].items():
    assert sha(M/path)==info['sha256']
    assert info['appliesTo']==freeze['effectiveTree']
    assert info['anchor']==info['reversesTo']
for path,h in freeze['fixed'].items():assert sha(M/path)==h,path
for path,h in freeze['files'].items():assert sha(path)==h,path
prior=old('freeze')
for path,h in prior['files'].items():assert sha(path)==h
assert freeze['motion']==sha('public/motion/actions.bin')
assert len(get('feedback'))>=10
assert [v['round'] for v in get('feedback')]==list(range(1,len(get('feedback'))+1))
assert all(set(['hypothesis','inputs','change','measured','feedback','decision','next','command','utc'])<=set(v) for v in get('feedback'))
assert '# pass 46' in (M/'checks/focused.txt').read_text()
assert '# fail 0' in (M/'checks/focused.txt').read_text()
assert 'Ran 2 tests' in (M/'checks/package.txt').read_text()
assert get('trial')['checks']==231 and len(get('trial')['overlap'])==1
h=get('height')
assert h['clear']==h['checks']==231
u,v=h['close']
gap=u['v']['gapUnits']/h['scale']
assert u['ids']==['away-7','home-11'] and .03032<gap<.03033
assert v['ids']==['away-9','home-9'] and dict(v['pads'])[.002] and not dict(v['pads'])[.004]
assert get('initial-sweep')['coverage']['counts']['unresolved']==101
assert get('columns')['coverage']['counts']['unresolved']==65
for label in ['near-pose','crossing']:
    w=get(label)
    verify(w['first']['hit'])
    a=w['audit']
    assert a['compared']==73 and not a['cut'] and a['launch']
    assert a['maxError']==a['newTicks']==0 and a['lastStep']==637
for label in ['direct','direct-earlier']:
    assert classify(get(label))==get(label+'-proof')
d=get('direct')
assert d['audit']==get('near-pose')['audit']
assert d['direct']['ball']==get('near-pose')['first']['ball']
assert d['direct']['time']==get('brackets')[-1]['toSec']
assert get('direct-proof')['result']=='posed crossing' and get('direct-earlier-proof')['result']=='no positive witness'
assert all(r['faces']==[22003,22349] for r in get('brackets'))
assert [r['parts'] for r in get('brackets')]==[1,2,4,8,16,32]
a,b=focus('principal'),focus('refined')
assert 29e-6<a['strict']-b['strict']<32e-6
assert b['strict']<=d['direct']['time']<=b['upper']<a['strict']
assert a['ballEnd']==b['ballEnd']
assert get('principal')['conditional']['first']['clearance']['closest']['gapMm']>3.95
assert a['supportedOnSegment']==b['supportedOnSegment']==[]
s=get('near-pose')['first']['support']
assert s[1]['right']['atStart'] and not s[1]['right']['atEnd']
a['comparison']=compare('principal')['comparison']
data=[a,b]
for name in sys.argv[1:]:
    assert name in ['plans','base','negative','pressure']
    assert (M/(name+'.json')).stat().st_mtime>when.timestamp()
    data.append(compare(name))
if 'base' in sys.argv:
    setup={row['case']:row['comparison']['setup'] for row in data if row['seed']==9894601}
    assert setup['plans']['planHashes']==setup['base']['planHashes'][::-1]
    assert setup['plans']['initialRoots']!=setup['base']['initialRoots']
    state=get('base-native')
    assert state['hash']==get('base')['hash'] and state['audit']['maxError']==0
    output=classify(state)
    assert output==get('base-native-proof')
    assert output['time']==get('base-proof')['upper'] and output['faces']==get('base-proof')['faces']
    next(v for v in data if v['case']=='base')['nativeCheck']=output
if 'plans' in sys.argv and 'pressure' in sys.argv:
    from endpoints import evaluate
    extra=evaluate()
    assert extra==get('endpoints-proof')
    for e in extra:
        row=next(v for v in data if v['case']==e['case'])
        assert row['proof']=='unresolved' and row['strict']==e['lower']<e['upper']<row['ballEnd']
        assert e['endpoint']['result']=='posed crossing'
        direct=get(e['case']+'-diagnostic')
        assert direct['audit']['newTicks']==0 and direct['audit']['maxError']==0
        verify(direct['first']['hit'])
        row['supplementalKnot']=e
for path in ['principal.json','principal-proof.json']:
    assert sha(M/path) in (M/'checks/challenge-window.txt').read_text()
report=dict(base=p['base'],effectiveTree=p['effectiveTree'],sourceFiles=len(freeze['files']),
    releasedBoxLowerMm=1000*gap,modelDifferenceUs=1e6*(a['strict']-b['strict']),
    nativeTime=d['direct']['time'],nativePitchDistance=math.dist([d['direct']['ball']['position'][k] for k in ('x','y')],get('direct-proof')['witness']['point'][:2]),
    cases=data)
for row in data:
    print(row['case'],row['proof'],row['priorFullPairs'],row['pairsExamined'],row['strict'],row['ballEnd'],row['ballOutcome'])
out=M/('validation.json' if len(sys.argv)>1 else 'original-validation.json')
content=(json.dumps(report,indent=2)+'\n').encode()
if out.exists():assert out.read_bytes()==content
else:
    with out.open('xb') as f:f.write(content)
print('Verified',len(data),'results. Summary SHA256',sha(out))
