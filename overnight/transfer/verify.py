"""Final consistency and chronology checks, independent of the simulation."""
import os, json, re, hashlib, subprocess, gzip, csv
from pathlib import Path
O=Path(os.environ['O'])
L=Path(os.environ['L'])
get=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
f=get(O/'freeze.json')
feedback=get(O/'feedback.json')
assert [a['round'] for a in feedback]==list(range(1,14))
assert feedback[10]['utc']<f['utc']<feedback[11]['utc']
assert all(all(x.get(k) for k in ('round','change','hypothesis','command','inputs','measured','feedback','decision','next')) for x in feedback)
assert all(sha(Path(k))==v for k,v in f['sources'].items())
assert sha(O/'results/original.json')==f['original'] and sha(O/'results/proof.json')==f['proof']
assert sha(O/'transfer.patch')=='3558b872a556a585ef0950982725fa45eb77d648d4d45b7a10b0aa51f20487a8'
assert 'Identical files: 9' in (O/'checks/repeat.txt').read_text()
assert 'tests 24' in (O/'checks/tests.txt').read_text()
assert 'fail 0' in (O/'checks/tests.txt').read_text()
assert 'fail 0' in (O/'checks/repeat.txt').read_text()
for name in ['receipt-2201.json.gz','inspection.csv','witness.json']:
    assert sha(O/name)==sha(O/'results'/name)
for name in ['HANDOFF.md','EVIDENCE.md','BOUNDARY.md','protocol.md']:
    text=(O/name).read_text()
    assert text.isascii()
    links=re.findall(r'\]\(([^)]+)\)',text)
    for link in links:
        target=link.strip('<>').split('#')[0]
        if not target.startswith('https://'): assert (O/target).is_file(),(name,target)
    print(name,len(links),'links, local targets verified')
d=gzip.decompress((O/'receipt-2201.json.gz').read_bytes())
input=json.loads(d)['input']
assert input['base']==f['base'] and input['fitted']==sha(Path('public/motion/actions.bin'))
w=get(O/'witness.json')
assert w['stockEvents']==input['events']
assert w['opening']['entry'] is None
for c,step,ms,intervals in zip(w['cuts'],[726,1022,1283],[49.212680,29.868084,8.333333],[162,56,261]):
    p=c['measured']
    h=next(v for v in w['impacts'] if v['time']==p['stockTime'])
    assert h['k']==step and p['segments']==intervals and p['outcome']=='miss'
    assert p['atStock']['gap']>0 and p['deltaMs'] is None
    assert c['check']['receiver']['time']==h['time']
    assert c['check']['tests']==22*4*intervals
    end=6*(h['tick']+1)
    assert abs((end/120-h['time'])*1000-ms)<1e-6
    assert end<len(input['motion']) and len(input['motion'][end])==22*6
    assert input['impacts'][w['impacts'].index(h)]['incident']==h['incident']
    print('cut',p['stock'],step,h['fraction'],'through step',end,'input available, no extension evaluated')
totals=get(O/'summary.json')
for group,passes,receipts in [('original',45,36),('heldout',49,38)]:
    data=get(O/'results'/(group+'.json'))
    assert data['totals']==totals[group]['totals']
    r=data['totals']
    assert r['observed']=={'miss':passes} and r['receipts']=={'miss':receipts}
    assert r['reaction']['gains']==0 and r['reaction']['losses']==0
    assert r['transportError']==0 and r['bisectionError']==0 and r['transformError']<1.21e-14
    if group=='heldout':
        assert [[c['setup']['seed'],c['setup']['variant']] for c in data['cases']]==f['starts']
    for c in data['cases']:
        assert all((p['deltaMs'] is None)==(p['outcome']=='miss') for p in c['passes'])
        assert all(len(c[k])==len(c['adjacent']) for k in ('geometry',))
    print(group,passes,'passes',receipts,'teammates',r['transforms'],'transforms')
for p in (O/'checks').glob('original-*.json'):
    row=get(p)
    assert row['seconds']==300 and row['samples']==6001
    assert row['hash300']==next(x for x in get(L/'references.json') if x['seed']==row['seed'])['hash300']
extended=[get(p) for p in (O/'checks').glob('original-*.json')]
assert len(extended)==6 and sum(x['turns'] for x in extended)==215345
assert sum(x['cues'] for x in extended)==924 and sum(x['neighbours'] for x in extended)==56
assert get(O/'inspection-check.json')['endpointComparisons']==660
assert get(O/'inspection-check.json')['maxError']==0
a=get(O/'early.json')
assert abs(a['stock']['reaction']['deltaMs']+38.28038553251645)<1e-10 and a['ablation']['outcome']=='miss'
assert a['first']['time']==a['renamed']['time']==a['reflected']['time']
assert not any(any(v['plants']) for v in a['anchors'][1:])
jobs=[json.loads(s) for s in (O/'cpu.jsonl').read_text().splitlines()]
assert [x['job'] for x in jobs if x['status']] == ['red']
assert sum(x['charge'] for x in jobs)<156 and max(x['wall'] for x in jobs)<34
assert subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()==f['base']
assert not subprocess.call(['git','diff','--quiet',f['base'],'--']) and not subprocess.call(['git','diff','--cached','--quiet'])
print(len(jobs),'batches before this check, charged',round(sum(x['charge'] for x in jobs),3),
      'CPU',round(sum(x['cpu'] for x in jobs),3),'largest',max(x['charge'] for x in jobs))
print('PASS. Feedback sequence, archive checks, freeze, inputs, repeat checks, research patch and all three exact boundaries verified.')
