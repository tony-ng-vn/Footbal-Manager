"""Read-only checks on the evidence package. Success requires the negative controls to fail."""
import csv,gzip,hashlib,json,re,tarfile
from collections import Counter
from pathlib import Path
o=Path(__file__).resolve().parent
get=lambda name:json.loads((o/(name+'.json')).read_text())
lines=lambda name:[json.loads(t) for t in (o/(name+'.jsonl')).read_text().splitlines()]
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def table(name):
    with gzip.open(o/(name+'.csv.gz'),'rt') as f:return list(csv.DictReader(f))
feedback=get('feedback')
assert [row['round'] for row in feedback]==list(range(38))
assert all(all(row.get(k) for k in ('hypothesis','change','command','inputs','outcome','feedback','decision','next')) for row in feedback)
f=get('FREEZE')
for arm in ('solver','full','after-both'):
    p=o/(arm+'.patch')
    assert digest(p)==f[arm]['sha256']
    assert b'/Users/' not in p.read_bytes() and b'artifacts/' not in p.read_bytes()
    guardlines=lambda mark:Counter(l[1:].strip() for l in p.read_bytes().splitlines() if l.startswith(mark) and re.search(rb'(\+\+impacts >|impacts = 0)',l))
    assert guardlines(b'+')==guardlines(b'-')
for arm,n in [('solver',15),('full',105)]:
    tests=(o/(arm+'-tests.txt')).read_text()
    assert 'pass '+str(n) in tests and 'fail 0' in tests
    assert 'diagnostics 0' in (o/(arm+'-types.txt')).read_text()
for arm in ['direct-angle','direct-impact']:
    assert get(arm)['version']['hash']==f['solver']['files']['src/small-match/rules/compression.ts']
assert get('direct-impact')['counts']['n']==900 and not get('direct-impact')['failures']
assert sum(k['n'] for k in get('direct-angle')['kinds'].values() if not k['fail'])==600
assert sum(k['rows'] for k in get('direct-stage')['results'].values() if not k['fails'])==2700
assert all(abs(x['vy']-x['expected'])<1e-7 for x in get('direct-stage')['slide'])
assert len(get('direct-stage')['slide'])==4
arms=lines('baselines')
assert [(q['fault'],q['open'],len(q['gap'])) for q in arms]==[(0,82,3),(0,82,3),(41,0,2),(41,0,2)]
assert sum(z['count'] for row in arms for z in row['paths'].values())==576
print('Patches, 38 feedback entries, 576 archived steps, 480 pressure rows and frozen tests verified.')
e=get('evidence-verified')
assert len(e['info'])==688 and len(e['history'])==8 and len(e['suspect'])==1
assert e['suspect'][0]['name']=='9871301/1/weak/false-47'
for arm in ('reference','both','verified'):
    m=get('evidence-'+arm)
    rows=table('evidence-'+arm)
    assert len(rows)==sum(i['players'] for i in m['tallies'].values())
    assert all(r['input']==e['info'][r['case']]['input'] for r in rows)
    assert all(r['input']==m['info'][r['case']]['input'] for r in rows)
    assert all(float(r['normal_Ns'])>0 for r in rows)
    if arm=='verified':
        for r in rows:
            assert float(r['gap_m'])<1e-13
            assert float(r['if_removed_mps' if r['reason']=='induced' else 'relative_mps'])<0
        assert not any(r['reason']=='unresolved' for r in rows)
        assert len([r for r in rows if r['family']=='pressure'])==926
    print(arm,len(rows),'player loads incl saved guard prefixes')
    a=[r for r in rows if r['family']=='pressure']
    print('pressure',dict(Counter(x['reason'] for x in a)),len({x['input'] for x in a if x['reason']=='openSupport'}),'over-gap inputs')
cuts=[1,2,4,8,16,32]
for arm,n in [('pressure',120),('ceiling',120),('oblique',128),('fixed',42),('dev',200),('fresh',64),('external',6)]:
    x=get('final-'+arm+'-split') if arm in ['pressure','ceiling','oblique','fixed'] else get('verified-'+arm)['splits']
    assert x['rows']==n and x['runs']==24*n and not x['symmetries']
    assert [s['n'] for s in x['by']]==cuts
    assert [s['guard'] for s in x['by']]==[0,0,0,0,0,int(arm=='external')]
    if arm!='external':assert not x['bad']
    else:assert len(x['bad'])==5 and {b['name'] for b in x['bad']}=={'9871301/1/weak/false-47'}
    changed=[t[0] for t in x['names'] if len(set(t[1]))>1 or len(set(t[2]))>1]
    print(arm,x['runs'],'max',x['worst'],'max dx,dv,dt,dw',*[format(max(y[j] for y in x['by']),'.7g') for j in ('dx','dv','dt','spin')], 'varied',changed)
    if arm in ['pressure','fixed']:assert not changed
for n in (1,32):
    z=get('final-audit-'+str(n))
    assert len(z['cases'])==410 and not z['notes'] and not z['drift']
    if n==1:
        assert z['tally']['reported']==3371 and z['tally']['group']==2990
        for key,t in z['cases'].items():
            now=e['info'][key]
            assert now['input']==t['input'] and now['output']==t['output']
    assert z['max']['gap']<1e-13 and z['max']['forceGap']<1e-13
    assert max(z['max'][k] for k in ('withoutReaction','forceWithout'))<0
    assert all(z['max'][kind+'-'+key]<tol for key,tol in [('momentum',1e-8),('angular',1e-8),('excess',1e-8),('work',1e-8),('cone',1e-6),('friction',1e-6),('closing',1e-6)] for kind in ['event','force'])
    assert len(table('final-audit-'+str(n)))==sum(c for k,c in z['tally'].items() if k.startswith('impulse-') or k=='force-bearing')
for family in ('fresh','external'):
    assert len(set(get(arm+'-'+family)['inputHash'] for arm in ['reference','both','verified']))==1
assert [len(get('verified-'+x)['audit']['drift']) for x in ['dev','fresh']]==[1,0]
assert len(get('chronology-checks')['flags'])==4
assert all(q['max']<q['tol'] for q in get('peaks'))
assert len(get('witnesses'))==6
for key,hits in [('stock',[15,32,18]),('r9',[34,35,35]),('9873900',[7,7,9]),('9873901',[11,11,12])]:
    src=get('live-compare')[key]
    assert [src[a]['hits'] for a in ['reference','both','verified']]==hits
    assert len(set((q['config'],q['pre'],q['entry']) for q in src.values()))==1
    assert src['verified']['open']==0
    if key in ('stock','r9'):
        s=[get('live-verified-'+key+'-'+str(n)) for n in [32,128]]
        assert s[0]['sampleHash']==s[1]['sampleHash']
        assert s[0]['summary']['groupHash']==s[1]['summary']['groupHash']
a=get('limit')
assert a['inside']==30 and len(a['changedBeforeLimit'])==4
assert abs(a['reference'][0]['deltaV'])<4e-9
assert a['reference'][1]['total']==106 and a['reference'][1]['within']==56
assert get('ideal-g0')['panel']['faults']==30 and get('ideal-default')['panel']['faults']==0
a,b,c,*others=get('minimal')
for x,y in zip(a['trials'],b['trials']):
    assert x['hash']==y['hash'] and x['steps']==y['steps']
assert c['name']=='axial-0.29' and c['trials'][0]['moments'][0]['actual']<-.079
assert [t['groups'] if not t.get('fault') else 'guard' for t in c['trials']]==[1,3,6,14,'guard','guard']
assert all(t['groups']==1 for t in next(q for q in others if q['name']=='axial-0.288')['trials'])
assert get('stop-check')['paths']==144 and max(get('stop-check')['maximumErrors'].values())<1e-12
assert 'guard after 24' in (o/'reproduce.log').read_text() and 'pass 24' in (o/'recheck-core.log').read_text()
portable=(o/'portable.log').read_text()
assert all(s in portable for s in ('pass 11','pass 24','negative diagnostic','portable 0 CPU'))
assert portable.count('guard after 24')==2
compact=get('decision')
assert compact['decision']=='hold' and compact['solver']==f['solver']['sha256'] and compact['full']==f['full']['sha256']
assert compact['minimalAirborne']['groups']==[1,3,6,14,'guard','guard']
assert compact['minimalAirborne']==get('decision-before-sole')['minimal']
assert compact['coMoving']['groups']==[0,1,3,7,15,'guard','guard']
assert compact['coMoving']['pairedGroups']==[0]*7 and compact['coMoving']['peakGap_m']==0
assert compact['coMoving']['workCheck']==get('bearing-bound')[1]
for x in get('bearing'):
    for t in x['trials']:
        if x['reserve'] or x['gap'] or x['delta'] or not x['U']:
            assert t['groups']==0 and not t.get('guard')
        else:
            assert t['peak']==0 and t['groups']==min(t['n']-1,24)
            assert bool(t.get('guard'))==(t['n']>=32)
            assert all(abs(h['t']-(i+1)/t['n']/120)<1e-14 for i,h in enumerate(t['loads']))
single=[q for q in get('sole') if q['U']==.05]
assert len(single)==2 and single[0]['trials'][5]['noRelease']==22
assert all(q['groups']==2 for q in single[1]['trials'])
plus=(o/'portable-plus.log').read_text()
assert all(s in plus for s in ('pass 11','pass 24','Negative result confirmed','portable-plus 0 CPU')) and plus.count('guard after 24')==4
assert (o/'closed-witnesses.log').read_text().count('matched exactly')==5
assert 'verify-closed 0 CPU' in (o/'closed-smoke.log').read_text()
assert (o/'coord-final.log').read_text().splitlines()[1]==(o/'coord.txt').read_text().splitlines()[0]
assert compact['pressure']==e['tallies']['pressure']
assert sum(x['runs'] for x in compact['core'].values())==9840
names=lambda name:{p:h for h,p in (line.split('  ',1) for line in (o/name).read_text().splitlines())}
deps=names('DEPENDENCIES.sha256')
assert len(deps)==45
for p,h in deps.items():assert digest(o.parent/p)==h,p
history=names('HISTORY.sha256')
with tarfile.open(o/'development.tar.xz','r|xz') as arc:
    actual={q.name:hashlib.sha256(arc.extractfile(q).read()).hexdigest() for q in arc if q.isfile()}
assert len(actual)==309 and actual==history
assert (o/'tables-archive.log').read_text().splitlines()[1:-1]==(o/'final-tables.txt').read_text().splitlines()[1:-1]
for p in o.glob('*.md'):
    for link in re.findall(r'\]\(([^)]+)\)',p.read_text('ascii')):
        if not link.startswith('https://'):assert (o/link).exists(),(p,link)
print('Verified 45 sibling dependencies, 309 original archive members, links and portable test counts.')
print('Correct rejection reproduced, including changed hit sequences, cut-only triggers, ankle residual and guard.')
if (o/'MANIFEST.sha256').exists():
    pairs=(o/'MANIFEST.sha256').read_text().splitlines()
    for line in pairs:
        h,p=line.split('  ',1)
        assert digest(o/p)==h,p
    print('All',len(pairs),'manifest digests matched.')
jobs=lines('cpu')
assert sum(j['charge'] for j in jobs)<185 and max(j['wall'] for j in jobs)<45
print('Before this call',len(jobs),'batches, measured child CPU',round(sum(j['cpu'] for j in jobs),3),'charged',jobs[-1]['total'],'max batch wall',max(j['wall'] for j in jobs))
