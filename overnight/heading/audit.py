"""Check the retained evidence, including adverse outcomes and exposure loss."""
import hashlib, json, math, os, subprocess
from pathlib import Path
out=Path(os.environ['HEADING_DIR'])
def read(name): return json.loads((out/(name+'.json')).read_bytes())
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def verify_limits(entry):
    assert entry['free']+entry['possibleCollision']==entry['steps']
    assert entry['violations']==0 and entry['maxSpeed']<=6+1e-8 and entry['maxYaw']<=6+1e-8
    assert entry['maxFreeAccel']<=9+1e-7 and entry['maxFlightDelta']<=1e-8
def equal(a,b): assert abs(a-b)<1e-7, (a,b)
def log(name): return (out/(name+'.log')).read_text()
freeze=read('freeze')
assert freeze['base']==subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
assert all(digest(Path(k))==v for k,v in freeze['files'].items())
assert all(digest(out/k)==v for k,v in freeze['plans'].items())
assert digest(out/'heading.patch')==freeze['patch']
assert '43' in log('test-frozen') and 'pass 43' in log('test-frozen') and 'fail 0' in log('test-frozen')
assert 'past progress must affect the request' in log('red')
rows=read('feedback')
assert len(rows)>=16 and [x['round'] for x in rows]==list(range(len(rows)))
assert all(all(x.get(k) for k in ['hypothesis','singleChange','inputs','outcome','command','feedback','decision','nextChange','recorded']) for x in rows)
print('source files',len(freeze['files']),'frozen plans',len(freeze['plans']),'round records',len(rows),'tests 43/43')
usage=[json.loads(x) for x in (out/'cpu.jsonl').read_text().splitlines()]
ledger={r['job']:r for r in usage}
assert len(usage)==len(ledger) and [r['job'] for r in usage if r['status']!=0]==['red']
assert all(r['cpu']<12 and r['elapsed']<12 for r in usage)
assert sum(r['cpu'] for r in usage)<45
assert all(ledger[name]['utc']>freeze['utc'] for name in ['withdraw','shift','ordinary'])
print('prior admitted CPU seconds',round(sum(r['cpu'] for r in usage),6),'maximum job',max(r['cpu'] for r in usage))
repeat=[]
for job in ['repeat-shadow','repeat-live','repeat-diagnostic','repeat-challenge']:
    check=log(job)
    for line in check.splitlines():
        if not line.startswith('identical '): continue
        name=line.split()[1]
        expected=digest(out/(name+'.json'))
        assert check.count(expected)==2 and expected in log(name)
        repeat.append(name)
assert sorted(repeat)==sorted('baseline progress guarded onset courses onset-courses withdraw single all onset-single onset-live ray pass shift ordinary'.split())
print('verified byte-identical artifacts',len(repeat))
for line in log('inputs').splitlines():
    if len(line)>65 and line[64:66]=='  ' and all(c in 'abcdef0123456789' for c in line[:64]):
        assert digest(out.parent/line[66:])==line[:64]
pose=out.parent/'reuse/pose'
for line in (pose/'EVIDENCE.sha256').read_text().splitlines():
    if line[66:] in ['stock.json','target-stock.json','target-repeat.json','pose-complete.patch']:
        assert digest(pose/line[66:])==line[:64]
stock=read('baseline')
assert stock['proof']==read('inert')['proof'] and stock['counts']['runFacingAgrees']==125
assert stock['events']==32 and stock['frames']==401 and stock['windows']==23
assert len(stock['rear'])==5 and len(stock['others'])==18 and all(r['fraction']>=.5 for r in stock['rear'])
assert all(r['ballOffset']>150 and r['maxRequestBody']==0 for r in stock['rear'])
assert sum(r['nearest']<2 for r in stock['rear'])==4
for key,expected in [('progress',(373,167,6)),('guarded',(181,0,0)),('onset',(57,0,0))]:
    d=read(key)
    r,c=d['result'],d['check']
    assert r['source']==stock['proof'] and r['stale']==0 and r['decisions']==8822
    assert (r['changed'],r['near'],c['retreat'])==expected
    assert c['total']==144 and not any(c[k] for k in ['short','fixed','tiny','longGap'])
    if key!='progress': assert [p['changed'] for p in r['rear']]==[20,0,0,0,0]
print('stock stream, 23 original intervals, 125 rear requests, shadow controls and old input digests verified')
for name in ('courses','onset-courses'):
    d=read(name)
    assert len(d['rows'])==44
    assert sum(r['useful'] for r in d['rows'])==(12 if name=='courses' else 8)
    for r in d['rows']:
        for x in r['limits']: verify_limits(x)
        if r['route'] in ('short','brief','long','pressed'): assert r['identical']
        if r['route']=='pressed': assert r['trial']['markerSeen']==100 and r['trial']['behind']>0
        assert not r['later'] and r['lost']==0
    print(name, d['summary'])
withdraw=read('withdraw')
assert len(withdraw['rows'])==8 and sum(r['worse'] for r in withdraw['rows'])==4
for row in withdraw['rows']:
    other=next(x for x in withdraw['rows'] if x['side']==row['side'] and x['bearing']==row['bearing'] and x['action']!=row['action'])
    for arm in ['stock','trial']:
        verify_limits(row[arm]['stats'])
        assert row[arm]['prefix']==other[arm]['prefix']
    assert row['worse']==(row['action']=='withdraw') and not row['lost']
    if row['action']=='withdraw':
        b=next(x for x in read('bound') if x['side']==row['side'] and x['bearing']==row['bearing'])
        assert b['unavoidable'] and b['trialEarliestSteps']>b['stockActualSteps']+1
        equal(b['actualDelaySeconds'],row['delay'])
        # Independent closed-form check. Sum v0 - k*a*dt through the last
        # uncapped step and then the constant speed tail in the favorable direction.
        v=row['trial']['cueSpeed']
        x=row['trial']['cuePosition']
        def closest(k):
            u=min(k,math.floor((v+6)*120/9))
            return x+(v*u-9*u*(u+1)/240-6*(k-u))/120
        n=b['trialEarliestSteps']
        assert closest(n-1)>3.05 and closest(n)<=3.05
        print('withdraw',row['side'],row['bearing'],'best x at steps',n-1,n,round(closest(n-1),6),round(closest(n),6))
for name in ['single','all','onset-single','onset-live','shift','ordinary']:
    r=read(name)
    if name not in ['shift','ordinary']: assert r['original']==stock['proof']
    for x in r['limits']: verify_limits(x)
    s,e=r['sightings'],r['events']
    assert s['stockFresh']-s['lost']['n']+s['gained']['n']==s['trialFresh']
    for k in ['lost','gained']: assert s[k]['cone']+s[k]['occluded']==s[k]['n']
    for t in e['timed'].values(): assert t['stock']-t['lost']+t['gained']==t['trial']
    assert len(r['rear'])==r['coverage']['stockRear']
    print(name,'changed',r['requests'],'lost and gained',s['lost']['n'],s['gained']['n'],'events exactly retained prefix',e['exact']['count'],'comparable',r['coverage']['comparable'])
single=read('onset-single')
assert single['applied']==read('single')['applied']==read('ray')['proof']
assert single['applied']['eventHash']==stock['proof']['eventHash']
assert single['sightings']['lost']['n']==len(read('ray')['losses'])==4
w=single['rear'][0]
equal(w['trial']['progress']-w['stock']['progress'],.982988806)
equal(w['stock']['arrival']-w['trial']['arrival'],.325)
assert not w['common'] and not w['lost']
for p in read('ray')['losses']:
    assert p['sees']['restoreOnlyEyePosition'] and not p['sees']['restoreOnlyGaze']
    assert p['sees']['removeBlockers'] and len(p['blockers'])==1
    q=p['blockers'][0]
    assert q['trial']['perpendicular']<.24<=q['stock']['perpendicular']
p=read('pass')
assert p['together']['proof']==read('onset-live')['applied']
assert len(p['isolated'])==1 and p['isolated'][0]['changed']==p['together']['changed']
assert p['together']['actorsThroughPass']==['away-8']
assert p['together']['reading']['sameBall'] and p['together']['reading']['sameSelf']
a,b=p['together']['atPass']
print('pass aim displacement in metres',math.hypot(a['aim']['x']-b['aim']['x'],a['aim']['y']-b['aim']['y']))
ordinary=read('ordinary')
assert ordinary['locomotion'][0]==ordinary['locomotion'][1]
assert ordinary['events']['exact']['count']==44 and ordinary['coverage']['stockRear']==0
assert ordinary['original']['eventHash']==ordinary['applied']['eventHash']
assert read('shift')['original']!=stock['proof']
print('All independent accounting checks passed. Both visibility and return-time failures retained.')
