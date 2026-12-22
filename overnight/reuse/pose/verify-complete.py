"""Validate both the original evidence and the separate request audit."""
from pathlib import Path
import runpy
out=Path(__file__).resolve().parent
core=runpy.run_path(str(out/'verify.py'))
load,sha,check=(core[k] for k in ['load','sha','check'])
assert sha(out/'pose-complete.patch')=='9acdc07b33e4ac3ae2a00b0ae66472e0d7e5307e0908728ad13cc68cc97f9667'
assert (out/'pose-complete.patch').read_bytes().startswith((out/'pose.patch').read_bytes())
for line in (out/'complete.sha256').read_text().splitlines():
    h,path=line.split('  ')
    assert sha(Path(path))==h
def checkProgress(r):
    n=r['eligible']
    assert r['sameAction']<=n and r['movingSameAction']<=r['sameAction']
    assert 0<=r['movingSameAction']<=r['atLeastHalf']<=n
    assert n==r['fraction']['n']==r['netMetres']['n']==r['targetAlongM']['n']
    return n+r['lost']
def clean(d):
    if isinstance(d,dict):
        return {k:clean(v) for k,v in d.items() if k not in {'destination','gameOnly'}}
    return d
def safe(d):
    if isinstance(d,dict):
        assert not set(d).intersection({'ox','oy','tx','ty','key','target','bearing','action','request','eventsRaw','position'})
        for v in d.values():safe(v)
    if isinstance(d,list):
        for v in d:safe(v)
def group(t):
    a,b,c=t['all'],t['rearward'],t['remaining']
    assert a['windows']==t['score']['n']
    assert b['windows']==a['shoulderRearward']==t['score']['rearward'][1]
    for key in ['windows','centres','support','cover','press','other','runFacingAgrees','targetBehindBody','freshBall','noBall','requestRearward','meshRearward','shoulderRearward']:
        assert a[key]==b[key]+c[key]
    for r in (a,b,c):
        n=r['centres']
        assert n==sum(r[k] for k in ['support','cover','press','other'])
        assert r['freshBall']+r['noBall']<=n and r['runFacingAgrees']<=n
        assert checkProgress(r['destination'])==r['windows']
for label in ('stock','reversed','exchanged'):
    file=out/('target-'+label+'.json')
    d=load(file)
    check(d)
    safe(d)
    inp=out/(label+'.json')
    r=load(inp)
    assert d['source']==r['reference']['digest'] and d['core']==sha(inp)
    for k in ['streamHash','poseHash','seed']:assert d[k]==r['game'][k]
    assert d['quiet']['all']['centres']==r['quiet']['angles']['shoulder']['retainedCentres']
    assert d['quiet']['score']['delta']==r['quiet']['angles']['shoulder']['gameMinusReference']['median']
    group(d['quiet'])
    assert sum(s['speedAndDirection']['all']['windows'] for s in d['sectors'].values())==r['brief']['exposure']['speedDirectionBall']['shoulder']['n']
    for k,s in d['sectors'].items():
        assert s['speed']['score']==r['brief']['ball']['parts'][k]['shoulder']
        for t in s.values():group(t)
    g=d['gameOnly']
    assert g['windows']==r['support']['game']['quiet']['accepted']==g['lost']+sum(checkProgress(g[k]) for k in ['rearward','remaining'])
    if label!='exchanged':assert clean(d)==load(out/('requests-'+label+'.json'))
    print(file.name,sha(file),'OK')
assert (out/'target-stock.json').read_bytes()==(out/'target-repeat.json').read_bytes()
assert (out/'all-tests.log').read_text().count('tests 22')==1
rounds=load(out/'feedback.json')
assert [v['round'] for v in rounds[:13]]==list(range(13))
for entry in rounds:assert all(entry.get(k) for k in ['hypothesis','singleChange','command','inputs','measuredOutcome','feedback','decision','nextChange'])
print('Verified the complete patch and files, three stock request audits, agreement with the earlier reports, no raw request fields and byte-identical repeat.')
print('Verified',len(rounds),'feedback entries.')
