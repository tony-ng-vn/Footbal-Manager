"""Extract the first differences in released inputs and sensed evidence, without Node."""
from pathlib import Path
import json, gzip
dest=Path(__file__).resolve().parent/'evidence'
def load(f):
    return json.loads(gzip.decompress((dest/(f+'.json.gz')).read_bytes()))['results']
test=load('proof2')
held=load('held')
def first(a,b,what,hz):
    return next((i/hz for i,(x,y) in enumerate(zip(a,b)) if what(x)!=what(y)),None)
def summary(t):
    a=t['first']
    return dict(kind=a['kind'],actor=a.get('name'),seconds=t['end']/120,
        closest=[(x['name'],x['step']/120,x['gapMm']) for x in t['near']],
        decisions=[(p['exit']['tick']/20,p['exit']['choice']) if p.get('exit') else None for p in t['players']])
def pair(base,trial):
    a,b=base['trace'],trial['trace']
    assert a['release']==b['release']
    assert a['players'][0]['config']==b['players'][0]['config']
    diffs=[]
    for n,(x,y) in enumerate(zip(a['players'],b['players'],strict=True)):
        assert x['config']['id']==y['config']['id']
        change=dict(id=x['config']['id'],
          observation=first(x['observations'],y['observations'],lambda r:r['sighting'],20),
          decision=first(x['decisions'],y['decisions'],lambda r:(r['choice'],r.get('reason')),20),
          samePoseHash=base['ref']['digests'][n]['sha']==trial['ref']['digests'][n]['sha'],
          differentOpeningPose=a['frames'][0]['poses'][n]!=b['frames'][0]['poses'][n])
        diffs.append(change)
    return dict(inputs=b['input'],original=summary(a),trial=summary(b),firstCommonDifferencesSeconds=diffs)
pairs={'half':pair(test['race'],test['half']),'ordinary':pair(test['race'],test['ordinary']),
       'arbitrary':pair(test['reversal'],test['arbitrary'])}
for key,trial in held.items():
    preset,side,tag=key.split('-')
    name={('9868800','Right'):'reversal',('9868800','Left'):'reverseLeft',
        ('9868503','Right'):'race',('9868503','Left'):'raceLeft'}[preset,side]
    result=pairs[key]=pair(test[name],trial)
    blue,red=result['firstCommonDifferencesSeconds']
    if tag=='lead':
        assert blue['samePoseHash'] and not blue['differentOpeningPose']
        assert red['differentOpeningPose'] and not red['samePoseHash']
        assert result['original']['decisions'][1][1]=='go'
        assert result['trial']['decisions'][1][1]=='decline'
        assert result['trial']['kind']==('clear' if preset=='9868800' else 'hit')
        print(key,json.dumps(result),flush=True)
raw=(json.dumps(pairs,indent=2)+'\n').encode()
path=dest/'comparisons.json'
if path.exists():assert path.read_bytes()==raw
else:
    with path.open('xb') as f:f.write(raw)
for name in ['reversal','residual','unknown','flying']:
    t=test[name]['trace']
    print(name, t['first'].get('velocityResidual'),t['first'].get('step'),
          t['support'] and [t['support'][k] for k in ('lowCount','duration','spanMm')], test[name]['ref'].get('archivedIssue'))
print('Checked',len(pairs),'pairs. Times use seconds after release. Null means no difference on the common prefix.')
