"""Recalculate distances and read the saved page and browser data without JavaScript."""
import base64, gzip, hashlib, json, math, os, re
from pathlib import Path

d, e = Path(os.environ['D']), Path(os.environ['E'])
binary = (d/'First touch.html').read_bytes()
def pack(name):
    match = re.findall(b'id="' + name + b'" type="application/octet-stream">([A-Za-z0-9+/=]+)</script>',binary)
    assert len(match)==1
    return base64.b64decode(match[0],validate=True)
def digest(b):
    return hashlib.sha256(b).hexdigest()
data = json.loads(gzip.decompress(pack(b'recordings')))
source = {}
tapes = data['clips']
browser = json.loads((d/'evidence/browser2.json').read_text())
assert digest(binary)==browser['summary']['sha256']
assert digest(pack(b'recordings'))==browser['summary']['payload']
assert pack(b'movements')==Path('public/motion/actions.bin').read_bytes()
assert not re.search(rb'<(?:link|script|iframe|video|img)\b[^>]*(?:href|src)=',binary)
names = {c['name'] for c in tapes.values()}
assert len(names)==8 and all('9868816' not in n for n in names)
for archive in ['held-out.jsonl.gz','clips.jsonl.gz']:
    with gzip.open(e/'replay'/archive) as f:
        for raw in f:
            c=json.loads(raw)
            if c['name'] in names: source[c['name']]=c
assert len(source)==8

def xyz(p):
    return [p[k] for k in 'xyz']
def centre(b):
    x,y,z=xyz(b['position'])
    return [x,y,z+.11]
def mix(a,b,f):
    return [u+(v-u)*f for u,v in zip(a,b)]
def minus(a,b):
    return [u-v for u,v in zip(a,b)]
def dot(u,v):
    return sum(a*b for a,b in zip(u,v))
def ball(c,t):
    x=t*c['hz']
    k=int(x)
    a=c['frames'][k]['ball']
    if k==len(c['frames'])-1: return centre(a)
    b=c['frames'][k+1]['ball']
    f=x-k
    for h in c['hits']:
        if h['k']==k:
            if t<=h['time']: return mix(centre(a),centre(h['incident']),f/h['fraction'])
            return mix(centre(h['outgoing']),centre(b),(f-h['fraction'])/(1-h['fraction']))
    return mix(centre(a),centre(b),f)
def endpoint(f):
    return {'centre':centre(f['ball']),'players':{p['id']:[p['x'],p['y']] for p in f['poses']}}
def previous(key,k):
    return tapes[key]['frames'][k]['ball']
def at(key,t):
    return ball(tapes[key],t)

errors=dict(distanceM=0,fraction=0,renderedRootM=0,renderedCentreM=0,forecastM=0,markerM=0,bootVelocityMps=0)
counts=dict(frames=0,markers=0,impulses=0,forecasts=0,swings=0,rendered=0)
report={'coordinates':'pitch x, pitch y, height in m. Ball centre includes 0.11 m. Seconds use the original clock.',
        'summary':counts,'maximumAbsoluteErrors':errors,'pairs':{},'trials':{}}
for key,visible in tapes.items():
    c=source[visible['name']]
    assert c['hz']==120 and c['duration']==c['credibleUntil']==2 and len(c['frames'])==241
    assert not any(c[k] for k in ('invalid','stop','rejected','issues'))
    for name in ['frames','hits','rejected','radius','duration','credibleUntil','idle','sightHz','hz']:
        assert c[name]==visible[name]
    out=report['trials'][key]=dict(archive=c['name'],initial=endpoint(c['frames'][0]),
                                  final=endpoint(c['frames'][-1]),contacts=[],players={})
    counts['frames']+=len(c['frames'])
    ids=[p['config']['id'] for p in c['players']]
    events={h['k']:h for h in c['hits']}
    assert len(events)==len(c['hits']) and list(events)==sorted(events)
    # Minimize linear relative motion on every original span, also after a release.
    best=[{'all':(math.inf,), 'Left':(math.inf,), 'Right':(math.inf,)} for _ in ids]
    for k,(a,b) in enumerate(zip(c['frames'],c['frames'][1:])):
        assert a['k']==k and b['k']==k+1
        h=events.get(k)
        ends=[(0,centre(a['ball']))]
        if h: ends.append((h['fraction'],centre(h['incident'])))
        ends.append((1,centre(b['ball'])))
        assert len(c['checks'][k])==len(ends)-1
        for span,(l,u),(r,v) in zip(c['checks'][k],ends,ends[1:]):
            assert l==span['from'] and r==span['to']
            for i,who in enumerate(ids):
                for j,side in enumerate(('Left','Right')):
                    for m,part in enumerate(('toe','heel')):
                        first,last=[xyz(z['poses'][i]['boots'][j][part]) for z in (a,b)]
                        start=minus(u,mix(first,last,l))
                        finish=minus(v,mix(first,last,r))
                        delta=minus(finish,start)
                        q=max(0,min(1,-dot(start,delta)/dot(delta,delta))) if dot(delta,delta) else 0
                        f=l+(r-l)*q
                        gap=math.hypot(*mix(start,finish,q))-.165
                        g0,f0=span['gaps'][4*i+2*j+m]
                        errors['distanceM']=max(errors['distanceM'],abs(gap-g0))
                        errors['fraction']=max(errors['fraction'],abs(f-f0))
                        for which in ('all',side):
                            best[i][which]=min(best[i][which],(gap,(k+f)/120,side,part))
                        counts['markers']+=1
    for h,screen in zip(c['hits'],c['measure']['events']):
        k,f=h['k'],h['fraction']
        i=ids.index(h['player'])
        j=int(h['side']=='Right')
        a,b=[xyz(row['poses'][i]['boots'][j][h['part']]) for row in c['frames'][k:k+2]]
        inc,rel=h['incident'],h['outgoing']
        assert (k+f)/120==h['time']==screen['time'] and h['tick']*6+h['substep']==k
        assert inc['position']==rel['position']
        boot=[(end-start)*120 for start,end in zip(a,b)]
        errors['bootVelocityMps']=max(errors['bootVelocityMps'],math.dist(boot,xyz(h['velocity'])))
        diff=minus(centre(inc),mix(a,b,f))
        errors['markerM']=max(errors['markerM'],abs(math.hypot(*diff)-.165-h['gap']))
        vi,vo=xyz(inc['velocity']),xyz(rel['velocity'])
        direction=[x/math.hypot(*diff) for x in diff]
        closing=-dot(minus(vi,boot),direction)
        leaving=dot(minus(vo,boot),direction)
        assert closing>0 and leaving>0 and vi!=vo
        out['contacts'].append(dict(time=h['time'],foot=[h['player'],h['side'],h['part']],
            step=k,fraction=f,tick=h['tick'],substep=h['substep'],centre=centre(inc),
            incidentMps=vi,releaseMps=vo,speedsMps=[math.hypot(*vi),math.hypot(*vo)],
            closingMps=closing,separatingMps=leaving,throughContact=screen['through'],
            longerSupport=screen['sustained'],flags=screen['failures']))
        counts['impulses']+=1
    for i,(p,q) in enumerate(zip(c['players'],visible['players'])):
        assert all(q[n]==v for n,v in p.items())
        cfg=p['config']
        swing=next((f['k']/120 for f in c['frames'] if f['poses'][i]['swing']),None)
        assert swing==q['launch']
        counts['swings']+=int(swing is not None)
        row=out['players'][cfg['id']]=dict(swing=swing,requestedSide=cfg['side'],exit=p['exit']['reason'],
            exitTime=p['exit']['time'],braking=q['braking'],observationsByDecision=[])
        for o in p['observations']:
            if o['time']<=p['exit']['time'] and o['sighting']:
                row['observationsByDecision'].append(dict(delivered=o['time'],captured=o['time']-o['sighting']['age']))
        for side,label in [('all','near'),(cfg['side'],'leg')]:
            g,t,s,part=best[i][side]
            assert abs(g-q[label]['gap'])<1e-12 and abs(t-q[label]['time'])<1e-9
            assert (s,part)==(q[label]['side'],q[label]['part'])
            row[label]=dict(leg=s,part=part,closestSeconds=t,minimumGapMm=1000*g)
        if q['prediction']:
            x=p['exit']['forecast']
            angle=cfg['angle']
            tx=cfg['x']+math.cos(angle)*x['x']-math.sin(angle)*x['y']
            ty=cfg['y']+math.sin(angle)*x['x']+math.cos(angle)*x['y']
            t=p['exit']['time']+x['due']
            actual=ball(c,t)[:2]
            distance=math.dist([tx,ty],actual)
            errors['forecastM']=max(errors['forecastM'],abs(q['prediction']['error']-distance))
            row['anticipation']=dict(at=t,forecast=[tx,ty],observedAfterward=actual,errorM=distance)
            counts['forecasts']+=1

for a,b,who in [('active','stride','home-8'),('active','solo','home-8'),
                ('active','opposite','home-8'),('active','aloneB','away-8'),('early','lag','home-8')]:
    p,q=tapes[a],tapes[b]
    def same_track(r):
        return [next(x for x in f['poses'] if x['id']==who) for f in r['frames']]
    assert same_track(p)==same_track(q)
    h=next(z for z in p['hits'] if z['player']=='away-8')
    change=next((i for i in range(241) if previous(a,i)!=previous(b,i)),None)
    assert change==(None if b=='aloneB' else h['k']+1)
    row=report['pairs'][a+' vs '+b]=dict(matchingPlayer=who,identicalPoses=241,
        firstDifferentSavedSample=change,sameBallStateThrough=2 if change is None else (change-1)/120,
        split=h['time'],splitVsOtherChordMm=math.dist(centre(h['incident']),at(b,h['time']))*1000,
        pitchSeparationM={str(t):math.dist(at(a,t)[:2],at(b,t)[:2]) for t in (1,1.25,1.5,2)})
    if b=='stride':
        row['leadMs']=1000*(q['hits'][0]['time']-h['time'])
        row['intervalMs']=1000*(q['hits'][1]['time']-q['hits'][0]['time'])
        row['passiveVsAbsentSeparationAt1sM']=math.dist(at('stride',1)[:2],at('solo',1)[:2])
        assert q['hits'][0]==tapes['solo']['hits'][0]
        assert q['players'][0]['exit']==p['players'][0]['exit']
    if b=='aloneB': assert p['hits']==q['hits']
    if b=='lag': assert p['hits'][0]==q['hits'][0]
    print(a,b,'first difference',change,'split centre vs other chord (mm)',row['splitVsOtherChordMm'])

verified=set()
for landmark in browser['landmarks']:
    t=landmark['t']
    for key,view in zip(landmark['keys'],landmark['views']):
        c=tapes[key]
        x,y,z=ball(c,t)
        errors['renderedCentreM']=max(errors['renderedCentreM'],math.dist([x,z,y],view['centre']))
        k=math.floor(t*120)
        f=t*120-k
        assert len(view['roots'])==len(c['players'])
        for i,(who,u,v,w) in enumerate(view['roots']):
            a,b=[c['frames'][j]['poses'][i] for j in [k,min(k+1,240)]]
            assert a['id']==b['id']==who
            xy=mix([a['x'],a['y']],[b['x'],b['y']],f)
            errors['renderedRootM']=max(errors['renderedRootM'],math.dist([xy[0],0,xy[1]],[u,v,w]))
        if t in (0,2): verified.add((key,t))
        counts['rendered']+=1
assert verified=={(key,t) for key in tapes for t in (0,2)}
report['verifiedBrowserEndpoints']=len(verified)
assert browser['movie']['release']['time']==tapes['active']['hits'][0]['time']
assert browser['scene']['at']==tapes['stride']['hits'][0]['time']
assert browser['reloaded']['at']==tapes['early']['hits'][1]['time']
print(counts,errors)
assert counts['impulses']==10 and counts['frames']==1928 and counts['swings']==11
assert max(errors.values())<1e-8
result=json.dumps(report,indent=2,allow_nan=False)+'\n'
dest=d/'evidence/measurements.json'
if dest.exists(): assert dest.read_text()==result
else: dest.write_text(result)
