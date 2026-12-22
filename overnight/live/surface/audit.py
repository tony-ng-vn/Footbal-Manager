"""Independent arithmetic on the raw admissions. No browser, Node or simulation imports."""
from pathlib import Path
from collections import Counter
from hashlib import sha256
from math import dist, hypot, atan2, degrees, isfinite
from statistics import median
import csv, gzip, json, io
S=Path(__file__).resolve().parent
E=S/'evidence'
sha=lambda data:sha256(data).hexdigest()
def read(file):
    data=(E/file).read_bytes()
    return json.loads(gzip.decompress(data) if file.endswith('.gz') else data)
def exact(path,data):
    if path.exists(): assert path.read_bytes()==data,path
    else:
        with path.open('xb') as f:f.write(data)
def near(a,b,tol=1e-10):assert abs(a-b)<=tol,(a,b,tol)
def xyz(p):return [p[k] for k in 'xyz']
def dot(a,b):return sum(u*v for u,v in zip(a,b,strict=True))
def sub(a,b):return [u-v for u,v in zip(a,b,strict=True)]
def angle(n,m):
    x,y,z=n
    a,b,c=m
    return degrees(atan2(hypot(y*c-z*b,z*a-x*c,x*b-y*a),dot(n,m)))
def centre(b):
    x,y,z=xyz(b['position'])
    assert z>=0
    return [x,y,z+.11]
def inspect(key,t):
    end=t['end'];a=t['first'];c=t['check'];limit=t['search']['until']
    assert t['hz']==120 and t['eyeHz']==20 and len(t['players'])==2
    assert 0<end<=limit<=240
    assert 'exit' not in a and 'outgoing' not in t
    assert t['frames'][0]['step']==0 and t['frames'][-1]['step']==end
    assert t['frames'][0]['ball']==t['release']
    assert all(0<=f['step']<=end and len(f['poses'])==2 and f['k']+f['f']<=end+1e-10 for f in t['frames'])
    assert {p['config']['id'] for p in t['players']}=={'home-8','away-8'}
    for p in t['players']:
        assert len(p['observations'])==len(p['decisions'])
        for tick,(seen,dec) in enumerate(zip(p['observations'],p['decisions'],strict=True)):
            assert tick==seen['tick']==dec['tick']
            assert seen['time']==dec['time']==tick/20<end/120
            assert seen['sighting']==dec['sighting']
            if seen['sighting'] is not None:
                age=seen['sighting']['age']
                assert 0<=age<=tick/20
                near(age,p['config']['delay']/20)
        if p['launch']>=0:
            assert p['exit']['choice']=='go'
            assert p['launch']==p['exit']['tick']*6
    if a['kind'] in ['hit','other']:
        assert end==a['step'] and a['lo']<=end<=a['hi']
        assert a['tick']*6+a['substep']==a['k']
        near(a['k']+a['fraction'],end)
        near(a['time'],end/120)
        assert c['confirmed'] and c['finer']['name']==a['name'] and c['finer']['kind']==a['kind']
        assert a['hi']-a['lo']<=.00024
        assert c['mm'][0]>0>c['mm'][1]
        assert len(c['others'])+len(c['bodyMm'])==5
        assert all(v>0 for v in list(c['others'].values())+list(c['bodyMm'].values()))
        b=t['frames'][-1]['ball']
        center=centre(b)
        residual=(dist(center,c['direct']['point'])-.11)*1000
        near(residual,c['direct']['gapMm'],1e-8)
        assert abs(residual)<.002
        assert abs(end-c['finer']['step'])/120*1e6<.1
        assert all(v['kind']=='clear' or v.get('name')==a['name'] or v['lo']>a['hi']+.00024 for v in t['search']['entries'])
        if a['kind']=='hit':
            assert a['centre']==center and xyz(b['velocity'])==a['incoming']
            near(sum(a['bary']),1,1e-6)
            assert min(a['bary'])>=-1e-5
            assert a['face']==c['direct']['face']
            near(hypot(*a['normal']),1)
            near(dot(sub(a['velocity'],a['incoming']),a['normal']),a['closing'])
            assert a['closing']>.0001 and a['sweep']>.0001
            assert a['velocityResidual']<=.05 and abs(a['closing']-a['sweep'])<=.05
            assert angle(a['normal'],c['finer']['normal'])<.01
            assert dist(a['velocity'],c['finer']['velocity'])<.05
            assert abs(a['closing']-c['finer']['closing'])<.05
            s=t['support']
            assert s['end']==end and s['id']+'/'+s['side']!=a['name']
            assert a['name'].startswith(s['id']+'/')
            if s['track']:
                spans=[max(row)-min(row) for row in zip(*s['track'])]
                near(1000*hypot(*spans),s['spanMm'])
                assert len(s['track'])==a['k']-s['start']+2
            else:assert s['spanMm'] is None
    elif a['kind']=='clear':
        assert end==240 and not t.get('stop')
        assert all(x['kind']=='clear' for x in t['search']['entries'])
        assert len(t['bands'])+len(t['near'])==2
    else:
        assert a['kind']=='unresolved' and end<=a.get('lo',limit)
        if key=='unknown':assert a['velocityResidual']>2 and a['step']>end
        assert not t['support']
    for n in t['near']:
        assert 0<=n['step']<=end and n['gapMm']>0
    for h in [t.get('marker'),*t['near'][:1]]:
        if h and h['step']<=end:
            row=next(x for x in t['frames'] if x['step']==h['step'])
            near((dist(centre(row['ball']),h['point'])-.11)*1000,h['gapMm'],1e-8)
    return a['kind']

def differences(x,y,key=''):
    if x==y:return
    if type(x)==dict:
        assert x.keys()==y.keys(),key
        for name,v in x.items():yield from differences(v,y[name],key+'.'+name)
    elif type(x)==list:
        for i,(a,b) in enumerate(zip(x,y,strict=True)):yield from differences(a,b,key+'.'+str(i))
    else:
        assert all(type(v) in [int,float] and isfinite(v) for v in [x,y]),(x,y,key)
        yield key,abs(x-y),x,y

credit=json.loads((S/'packaging.json').read_text())
html=(S/'Inspect the pass.html').read_bytes()
assert sha(html)==credit['final']
assert sha(html.split(b'<script type="module">')[1].split(b'</script>')[0])==credit['module']
test=read('proof2.json.gz');held=read('held.json.gz')
assert test['module']==held['module']==credit['module']
assert test['page']==credit['tested'] and held['page']==credit['final']
assert test['results']==read('proof1.json.gz')['results']
assert len(held['results'])==12 and len(test['results'])==21
assert {tuple(t['trace']['input'][k] for k in ['seed','side','phase','mm']) for t in held['results'].values()}=={
    (seed,side,phase,mm) for seed in [9868800,9868503] for side in ['Right','Left']
    for phase,mm in [(-.123456,0),(.371,0),(0,19.3)]}
report={}
ledger=io.StringIO()
sheet=csv.writer(ledger,lineterminator='\n')
sheet.writerow('group case seed side strideOnly phase mm blueDecision redDecision marker oldSeconds oldGapMm first actor step seconds fraction minMm supportMm stop'.split())
for label,g in [('development',test),('held',held)]:
    kinds=Counter()
    for key,r in g['results'].items():
        t=r['trace']; a=t['first']; m=t['marker'] or {}; i=t['input']
        kinds[inspect(key,t)]+=1
        sheet.writerow([label,key,i['seed'],i['side'],i['stride'],i['phase'],i['mm'],
            *[p.get('exit',{}).get('choice') for p in t['players']],m.get('name'),m.get('time'),m.get('gapMm'),
            a['kind'],a.get('name'),t['end'],t['end']/120,a.get('fraction'),
            t['near'][0]['gapMm'] if t['near'] else '',(t['support'] or {}).get('spanMm'),a.get('reason')])
        if key in ['residual','residualLeft']:
            ref=r['ref']; issue=ref['archivedIssue']
            assert issue['reason']=='missed residual entry' and ref['removed']==154
            assert t['end']<m['step']<issue['k']+issue['fraction']<ref['recordedHits'][1][2]
    report[label]=dict(counts=kinds,removed=sum(r['ref']['removed'] for r in g['results'].values()))
assert report['held']['counts']=={'hit':10,'clear':2}
for side in ('Left','Right'):
    for seed in (9868800,9868503):
        row=held['results'][f'{seed}-{side}-lead']
        t=row['trace']
        assert t['players'][1]['exit']['choice']=='decline'
        reference=test['results'][('race' if seed==9868503 else 'reversal' if side=='Right' else 'reverse')+('Left' if side=='Left' else '')]
        assert reference['trace']['players'][1]['exit']['choice']=='go'
        assert reference['trace']['release']==t['release']
        assert row['ref']['digests'][0]['sha']==reference['ref']['digests'][0]['sha']
        assert t['first'].get('name')==('home-8/'+side if seed==9868503 else None)
report['pair']={}
for key in ['race','half','reversal','residual','pass','arbitrary','body','flying','unknown']:
    row=test['results'][key]; t=row['trace'];a=t['first'];m=t['marker'] or {}
    report['pair'][key]=dict(kind=a['kind'],name=a.get('name'),seconds=t['end']/120,
        old=m.get('time'),oldMm=m.get('gapMm'),minMm=t['near'][0]['gapMm'] if t['near'] else None,
        supportMm=(t['support'] or {}).get('spanMm'),bluePose=row['ref']['digests'][0]['sha'])
assert report['pair']['race']['bluePose']==report['pair']['half']['bluePose']
blocks=[]
for label in ['fresh','transfer']:
    group=read(label+'.json')['out']
    for row in group:
        a=row['first'];b=row['trial']
        if a['kind']!='other':continue
        assert a['name'].endswith('/body') and a['step']==row['end']
        assert row['check']['mm'][0]>0>row['check']['mm'][1]
        if b['kind']=='hit':
            assert b['step']>a['step']
            blocks.append(row['name'])
        assert all(v is None or v<a['step']/120 for v in row['observers'])
    report[label]=dict(n=len(group),bodies=sum(r['first']['kind']=='other' for r in group))
assert report['fresh']['bodies']+report['transfer']['bodies']==28
assert len(blocks)==15 and sorted(blocks)==sorted(x['name'] for x in read('cohorts.json')['later'])
report['falseLater']=len(blocks)
hardware=read('browser2/browser.json'); actual=read('browser2/readings.json.gz')
assert hardware['file']==credit['tested'] and hardware['profileRemoved'] and hardware['closed'] and hardware['unchanged']
assert hardware['failures']==hardware['errors']==[] and hardware['guard']['peakRssMiB']<2304
assert hardware['guard']['cpu']<24 and hardware['guard']['seconds']<38
assert hardware['idle']['draws']==hardware['idle']['renders']==0
assert hardware['blocked']['renders']==0 and hardware['blocked']['state']=='unavailable'
assert set(hardware['protocols'])=={'file:'} and 'Metal' in hardware['gpu']['renderer']
assert [v['width'] for v in hardware['sizes']]==[1200,390]
assert all(v['width']==v['scroll'] for v in hardware['sizes'])
assert len(hardware['cases'])==len(actual)==20
diffs=[];maxPhysical=0
for observed,receipt in zip(actual,hardware['cases'],strict=True):
    key=observed['key']
    assert receipt['key']==key and observed['tag']==receipt['tag']
    r=test['results'][key]
    t=observed['actual']
    inspect(key,t)
    changes=list(differences(t,r['trace']))
    assert (not changes)==(r['digest']==receipt['digest'])
    if changes:
        other=[v[1] for v in changes if v[0]!='.check.delta.normalDeg']
        maxPhysical=max(maxPhysical,max(other,default=0))
        top=max(changes,key=lambda v:v[1])
        diffs.append(dict(key=key,total=len(changes),largest=top))
        if top[1]>1e-7:
            assert top[0]=='.check.delta.normalDeg' and key=='recovered'
            for q in [t,r['trace']]:
                assert angle(q['first']['normal'],q['check']['finer']['normal'])<1e-9
assert maxPhysical<1e-7
geom=hardware['geometry']
assert len(geom)==18 and all(x['margin']>0 for x in geom)
assert all(x['gapMm']<1e-4 and x['ballMm']<1e-4 and (x['error'] or 0)<1e-4 for x in geom)
ms=[x['elapsed'] for x in hardware['cases']]
report['browser']=dict(file=hardware['file'],settings=len(set(r['key'] for r in actual)),cases=len(actual),
    identical=len(actual)-len(diffs),diffs=diffs,maxOther=maxPhysical,poses=len(geom),points=sum(r['n'] for r in geom),
    maxWorldMm=max(r['gapMm'] for r in geom),maxBallMm=max(r['ballMm'] for r in geom),
    maxDisplayGapMm=max(r['error'] or 0 for r in geom),readyMs=hardware['readyMs'],snapshotMs=[min(ms),median(ms),max(ms)],
    minMarginPx=min(r['margin'] for r in geom),guard=hardware['guard'])
exact(E/'chronology.csv',ledger.getvalue().encode())
exact(E/'stats.json',(json.dumps(report,indent=2)+'\n').encode())
print(json.dumps({k:report[k] for k in ['development','held','fresh','transfer','falseLater','browser']}))
