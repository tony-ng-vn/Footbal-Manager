"""Independent accounting, chronology and offline coordinates. Never integrates a match."""
from pathlib import Path
import json,os,hashlib,gzip,math,collections,csv,io,sys
d=Path(os.environ['D'])
load=lambda p:json.loads(p.read_bytes())
digest=lambda b:hashlib.sha256(b).hexdigest()
def save(name,payload):
    f=d/name
    if f.exists(): assert f.read_bytes()==payload,f
    else:
        with f.open('xb') as out:out.write(payload)
def report(name,row):
    save(name,(json.dumps(row,indent=2)+'\n').encode())
def number(x):
    assert x is not None and math.isfinite(x)
    return x
def almost(a,b,tol=1e-9):assert abs(number(a)-number(b))<tol,(a,b)
def ball(b):return [b[key][axis] for key in ('position','velocity','spin') for axis in 'xyz']
def check_arc(x,foot):
    p=x['ball'][:3]
    p[2]+=.11
    return min(math.dist(p,f[j:j+3])-.165 for f in x[foot][9:11] for j in (0,3))
def counts(a):return dict(collections.Counter(a))
def first(r):return r['surface']['first']
def tag(r):return [r['seed'],r['variant'],r['release']]
def brief(r):
    q=r['surface']; h=q['first']
    return dict(tag=tag(r),stock=r['stock'],named=r['named'],old=r['old'],launchSpeed=r['launchSpeed'],lag=q['deltaMs'],
        player=h['player'],side=h['side'],part=h['region'],at=h['time'],speed=h['speed'],closing=h['closing'],
        marker=r['marker']['deltaMs'],support=h['support'],otherSole=h['clearance']['otherFoot']['lowMm'],
        nearest=h['clearance']['closest']['gapMm'],opponent=h['clearance'].get('rival',{}).get('gapMm'))
def prior(r):return r.get('pair') is not None
groups={}
for key in ['original','heldout','fresh']:
    summary=load(d/'data'/(key+'.json'))
    rows=[]
    for case in summary['inputs']:
        f=d/'data'/(str(case['setup']['seed'])+'-'+case['setup']['variant']+'.json.gz')
        c=json.loads(gzip.decompress(f.read_bytes()))
        assert case['audit']==c['audit'] and case['setup']==c['setup'] and case['selection']==c['selection']
        # The motor updates during a restart wait. A spin sample exists
        # only when stepBall runs. Both pre-cut streams were compared in
        # order in record(), including the exact sparse rotation samples.
        assert c['audit']['samples']==681 and c['audit']['storedSteps']==4080
        assert 0<c['audit']['turns']<=c['audit']['storedSteps']
        rows.extend(c['passes'])
    assert len(rows)==summary['passes']
    for r in rows:
        if r.get('excluded'):continue
        assert r['audit']['maxError']==0 and r['transport']==0
        almost((r['k']+r['f'])/120,r['old'])
        for name in ['marker','surface']:
            v=r[name]
            assert v['end']['at']<=r['old']+.25000000001 and v['command']['at']<=r['old']+r['remainderMs']/1000+1e-11
            assert v['atCut']['at']<=r['old']+1e-11
            if v.get('head'):
                arc=v['head']
                assert arc['k']==r['k'] and arc['lo']==r['f'] and arc['start']==r['incident']
            hit=v['first']
            if hit:
                almost(hit['time'],v['end']['at'])
                almost(v['deltaMs'],(hit['time']-r['old'])*1000)
                if hit['reason']=='entry':
                    assert hit['closing']>0
                    if name=='surface':
                        assert hit['beforeMm']>0>hit['afterMm'] and abs(hit['gapMm'])<=.002
                        assert hit['velocityResidual']<=.05 and hit['closingResidual']<=.05 and hit['oneSided']<=.05
                        assert hit['clearance']['closest']['gapMm']>.05
                        assert hit['swatches']==['boots']
                        p=ball(hit['incident'])[:3];p[2]+=.11
                        almost(math.dist(p,hit['point']),.11,2e-6)
                        almost(sum((x-y)*z for x,y,z in zip(hit['velocity'],ball(hit['incident'])[3:6],hit['normal'])),hit['closing'])
            else:
                almost(v['end']['at'],r['old']+.25)
                assert v['deltaMs'] is None
                if name=='marker':assert v['nearest']['gap']>0
        q=r['surface'];pair=q.get('pair')
        if pair:
            assert pair['time']<=q['end']['at']+2e-6
            assert r['strict']==pair['reason']
            almost(r['stop'],pair['time'])
        else:assert r['strict']==q['outcome']
    a=[r for r in rows if r['eligible']]
    assert len(a)==summary['eligible']
    for fn,name in [(lambda r:r['strict'],'strict'),(lambda r:r['surface']['outcome'],'surface'),(lambda r:r['marker']['outcome'],'marker')]:
        for subset,field in [(rows,'primary'),(a,'receipts')]:
            assert counts(fn(r) for r in subset)==summary[field][name]['final']
            h=[0]*6
            for r in subset:
                if fn(r)!='same-teammate':continue
                m=r['marker' if name=='marker' else 'surface']['deltaMs']
                j=next(i for i,v in enumerate([0,50,100,150,200,250.00000001]) if m<=v)
                h[j]+=1
            assert h==list(summary[field][name]['receiver'].values())[:6]
    clean=[r for r in a if r['strict']=='same-teammate']
    conditional=[r for r in a if r['surface']['outcome']=='same-teammate']
    shots=[first(r) for r in rows if first(r) and first(r)['reason']=='entry']
    near=lambda name:min((h['clearance'][name]['gapMm'] for h in shots if name in h['clearance']),default=None)
    groups[key]=dict(n=len(rows),eligible=len(a),strict=[brief(r) for r in clean],extraRival=[brief(r) for r in a if r['strict']=='rival'],
        strictAnchor=sum(first(r)['support']['other']['held'] for r in clean),
        conditionalAnchor=sum(first(r)['support']['other']['held'] for r in conditional),
        knownContactSupport=sum(first(r)['support']['other']['held'] for r in clean if r['stock']==r['named']),
        pairedCounts=counts(r['surface']['outcome'] for r in a if prior(r['surface'])),
        minOtherFootMm=near('otherFoot'),minNonShoeMm=near('body'),minRivalMm=near('rival'),
        maxResidualMm=max(h['residualMm'] for h in shots),
        maxClosingResidual=max(h['closingResidual'] for h in shots),
        earlyCommands=counts(r['surface']['command']['outcome'] for r in a),
        pairInsideBroadSweep=sum(prior(r['surface']) and min(r['surface']['pair']['distance'])<=2.1 for r in a),
        races=[r['surface']['first']['race'] for r in rows if (first(r) or {}).get('race')])
    print(key,dict((k,v) for k,v in groups[key].items() if k not in ('strict','extraRival')))
    if key=='heldout':
        old=json.loads(gzip.decompress((d/'data/9885800-base.json.gz').read_bytes()))['earlier']['result']
        print('Separate original action',old['first']['time'],old['deltaMs'],old['first']['side'],old['first']['part'])
    if key=='fresh':
        p=[r for r in clean if r['seed']==9894601]
        assert len(p)==2 and set(r['variant'] for r in p)=={'base','ends'}
        almost(p[0]['stop'],p[1]['stop'])
        for i,j in zip(first(p[0])['point'],first(p[1])['point']): print('paired surface coordinate',i,j)
        print('fresh strict',[(r['variant'],r['stock'],r['named'],r['surface']['deltaMs']) for r in clean])
report('validation.json',groups)
assert all(r['ok'] for r in load(d/'results/discrepancy.json'))
for key in ['original','fresh']:
    assert all(r['refinement']['ok'] for r in load(d/('results/challenge-'+key+'.json')))
# Offline inspection cuts, always labelled with the conservative world stop.
buf=io.StringIO()
writer=csv.writer(buf,lineterminator='\n')
writer.writerow(['source','seed','variant','release_s','stock_actor','strict','strict_stop_s','material','t_s','k','fraction','ball_x','ball_y','ball_z_bottom','ball_vx','ball_vy','ball_vz','spin_x','spin_y','spin_z','body','player','x','y','vx','vy','facing','gaze','phase','turn_rate','side','heel_x','heel_y','heel_z','toe_x','toe_y','toe_z','fitted_clearance','anchor_across_step'])
tracked=0
interesting=[]
for name in ['focal','original','heldout','fresh']:
    witness=load(d/'replays'/(name+'.json'))
    for row in witness['rows']:
        branch=row['fixedPairMotion'];frames=branch['frames'];m=branch['material']
        assert len(frames)>1
        assert frames[0]['time']==row['release']
        cut=next(v for v in frames if v['time']==row['old'])
        assert cut['ball']==row['incident']
        almost(check_arc(cut,'owner'),branch['atCut']['gap'])
        for j,v in enumerate(frames):
            tracked+=1
            almost((v['k']+v['f'])/120,v['time'])
            almost(math.dist(v['owner'][1:3],v['opponent'][1:3]),v['distance'])
            assert v['owner'][0]==row['actor']
            if j>1: assert (v['time']-frames[j-1]['time'])<=1/120+1e-10
            for who,key in [('stock-actor','owner'),('closest-opponent','opponent')]:
                p=v[key]
                for side,index in [('Left',9),('Right',10)]:
                    writer.writerow([name,row['seed'],row['variant'],row['release'],row['actor'],row['strict']['outcome'],row['strict']['time'],m['outcome'],
                       v['time'],v['k'],v['f'],*v['ball'],who,*p[:9],side,*p[index]])
        end=frames[-1]
        almost(end['time'],m.get('first',{}).get('time',row['old']+.25))
        for dec in branch['decisions']:
            assert dec['tick']/20<=end['time']
            if dec['from']=='live':
                assert dec['last']==row['passer'] and dec['lastTime']==row['release']
                assert dec['ball']==next(v['ball'] for v in frames if v['time']==dec['tick']/20)
        if (name=='focal' and row['actor']=='away-6') or (row['seed']==2203 and row['actor']=='away-6') or (name=='fresh' and row['strict']['outcome'] in ('same-teammate','rival')):
            last=m['first']
            print('snapshot',name,row['actor'],m['outcome'],m['ms'],last['speed'],last['closing'],'clear',last['clearance']['otherFoot']['lowMm'],'distance',end['distance'],'live',[(v['tick'],v['owner']['action'],v['other']['action']) for v in branch['decisions'] if v['from']=='live'])
            interesting.append(dict(seed=row['seed'],variant=row['variant'],passer=row['passer'],named=row['named'],actor=row['actor'],old=row['old'],
                launchSpeed=row['launchSpeed'],strict=row['strict'],fixedActor=dict(sphere=branch['marker'],material=m,release=frames[0],cut=cut,end=end,
                    newDecisions=[dec for dec in branch['decisions'] if dec['from']=='live'])))
save('coordinates.csv',buf.getvalue().encode())
report('witness.json',dict(specification=witness['specification'],scope='Owner means stock comparison player only. Conditional tracks cannot lift any strict veto.',passages=interesting))
print('Validated',tracked,'clock samples and',4*tracked,'foot endpoint records')
