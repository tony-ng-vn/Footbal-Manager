"""Descriptive counts. No game code is called and no player names leave the reader."""
import collections,sys,math,json,hashlib,itertools,gzip,statistics,bisect
from pathlib import Path
from retention import Tape,SEEDS
D=Path(__file__).resolve().parent
EPS=1e-8
def secs(t):
    h,m,s=t.split(':')
    return 3600*int(h)+60*int(m)+float(s)
def xy(e):return (e['position']['x'],e['position']['y'])
def sx(p):return (p[0]*105/120,p[1]*68/80)
def change(a,b,c,d):
    m,n=math.dist(a,b),math.dist(c,d)
    if m<1e-4 or n<1e-4:return None
    cosine=sum((y-x)*(w-z) for x,y,z,w in zip(a,b,c,d))/(m*n)
    return math.degrees(math.acos(max(-1,min(1,cosine))))
def empty(a,b,t,received,team,**kw):
    return dict(incoming=math.dist(a,b),travel=received-t,moves=None,outgoing=None,angle=None,result=None,
        delay=None,delta=None,delivered=None,team=team,at=t,when=received,window=0,**kw)
def later(r,a,b,c,d,t,result,delivered):
    r.update(moves=math.dist(b,c),angle=change(a,b,c,d) if d else None,result=result,
        delay=max(0.,t-r['when']),delta=t-r['at'],outgoing=math.dist(c,d) if d else None,delivered=delivered)
def sim(events):
    count=collections.Counter();blocks=[];dead=True
    for t,ch in itertools.groupby(events,key=lambda e:e['time']):
        batch=list(ch)
        if blocks:assert t+EPS>=blocks[-1][0]
        stop=[z for z in batch if z['kind'] not in ('control','touch','strike')]
        hits=[z for z in batch if z['kind'] in ('touch','strike')]
        if not hits and not stop:continue
        if blocks and abs(t-blocks[-1][0])<EPS:
            assert not stop and not blocks[-1][1]
            blocks[-1][2].extend(hits)
        else:blocks.append((t,stop,hits,dead))
        if hits:dead=False
        if stop:dead=True
    def ident(i):
        if i>=len(blocks):return None
        t,stop,hits,dead=blocks[i]
        return hits[0] if not stop and len({h['player'] for h in hits})==1 else None
    def mate(a,b):return bool(b and a['team']==b['team'] and a['player']!=b['player'])
    rows=[]
    for i,(t,stop,hits,dead) in enumerate(blocks):
        for a in hits:
            if a['kind']!='strike' or a['action']!='pass':continue
            count['all']+=1
            if dead:count['restart']+=1;continue
            if not ident(i) or len([x for x in hits if x['kind']=='strike'])!=1:
                count['ambiguous source']+=1;continue
            b=ident(i+1);end=2700 if t<2700 else 5400
            if not b or not b['time']<end:
                count['break or simultaneous']+=1;continue
            if not mate(a,b):count['same actor' if a['player']==b['player'] else 'opponent']+=1;continue
            count['recipient']+=1
            r=empty(xy(a),xy(b),t,b['time'],a['team'],actor=b['player'],passer=a['player'],receiving_intent=b['action'],first=b['kind'],carries=0)
            rows.append(r)
            for j in range(i+1,len(blocks)):
                g=ident(j)
                if not g or g['player']!=b['player'] or g['time']>=end:break
                if g['time']>b['time']+5+EPS:break
                r['window']+=1
                moves=blocks[j][2]
                acts=[h for h in moves if h['kind']=='strike' and h['action'] in ('pass','shoot')]
                if not acts:
                    r['carries']+=sum(h['kind']=='strike' for h in moves)
                    continue
                if len(acts)>1:count['multi action']+=1;break
                c=acts[0];d=ident(j+1)
                if d and d['time']>=end:d=None
                later(r,xy(a),xy(b),xy(c),xy(d) if d else None,c['time'],c['action'],mate(c,d))
                r.update(request=c.get('decisionTick'),speed=c.get('speed'),through=d['time']-c['time'] if d else None)
                break
    return rows,count
def name(e):return e['type']['name']
def trans(a):return a.get('pass',{}).get('height',{}).get('name')
def real(events):
    count=collections.Counter()
    byid={e['id']:e for e in events};assert len(events)==len(byid)
    nextact=None;nxt={}
    for e in reversed(events):
        if name(e) in ('Pass','Shot'):
            nxt[e['id']]=nextact
            nextact=e
    rows=[]
    for e in events:
        if name(e)!='Pass':continue
        h=e['pass'];count['all']+=1
        if e['period'] not in (1,2) or h.get('outcome') or e['play_pattern']['name']!='Regular Play' or 'type' in h or 'recipient' not in h:
            count['not regular completed']+=1;continue
        count['regular completed']+=1
        if trans(e)!='Ground Pass':count['other height']+=1;continue
        rec=h['recipient']['id'];team=e['team']['id']
        if e['player']['id']==rec:count['self']+=1;continue
        bs=[byid[i] for i in e.get('related_events',[]) if i in byid and name(byid[i])=='Ball Receipt*']
        if len(bs)!=1:count['receipt link']+=1;continue
        b=bs[0]
        if b.get('ball_receipt',{}).get('outcome') or b['player']['id']!=rec or b['team']['id']!=team or b['period']!=e['period']:
            count['incompatible']+=1;continue
        t,u=secs(e['timestamp']),secs(b['timestamp']);p,q=sx(e['location']),sx(h['end_location'])
        if u<t-EPS:count['earlier arrival']+=1;continue
        if not 'duration' in e:count['missing duration']+=1;continue
        count['recipient']+=1
        r=empty(p,q,t,u,0,duration=e['duration'],clock=u-t-e['duration'],gap=math.dist(q,sx(b['location'])),pressure=bool(b.get('under_pressure')))
        rows.append(r)
        c=nxt[e['id']]
        if c is None or c['period']!=e['period'] or c['possession']!=e['possession'] or c['team']['id']!=team or c['player']['id']!=rec:
            count['other next']+=1;continue
        v=secs(c['timestamp'])
        if v<u-EPS:count['early next']+=1;continue
        if v>u+5+EPS:count['late next']+=1;continue
        s=c.get('pass',{})
        delivered=name(c)=='Pass' and not s.get('outcome') and 'recipient' in s and s['recipient']['id']!=rec
        later(r,p,q,sx(c['location']),sx(s['end_location']) if 'end_location' in s else None,v,'pass' if name(c)=='Pass' else 'shoot',delivered)
        r.update(ground=trans(c)=='Ground Pass',next_regular=c['play_pattern']['name']=='Regular Play' and 'type' not in s)
    return rows,count
def q(v,p=.5):
    if not v:return None
    a=sorted(v);return round(statistics.median(v) if p==.5 else a[max(0,math.ceil(len(a)*p)-1)],5)
def stats(rows):
    p=[r for r in rows if r['result']=='pass']
    dt=[r['delay'] for r in p]
    fast=[r for r in p if r['delay']<=.25+EPS]
    valid=[r for r in p if r['delivered'] and r['outgoing']>=4]
    useful=[r for r in valid if r['delay']<=.25+EPS]
    cond=lambda x:sum(t<=x+EPS for t in dt)
    return dict(n=len(rows),passes=len(p),shots=sum(r['result']=='shoot' for r in rows),
        zero=cond(0),quick=cond(.10),rapid=cond(.25),early=cond(.50),one=cond(1),
        lag=q(dt),late=q(dt,.9),fly=q([r['travel'] for r in p]),allfly=q([r['travel'] for r in rows]),median_distance=q([r['incoming'] for r in p]),
        next=q([r['delta'] for r in p]),same_start=sum(r['moves']<.001 for r in fast),
        fast_median_speed=q([r['incoming']/r['travel'] for r in fast if r['travel']>0]),
        next_step=q([r['moves'] for r in p]),valid=len(valid),useful=len(useful),
        useful_across=sum(r['angle']>=45 for r in useful), useful_lateral=sum(45<=r['angle']<135 for r in useful),
        returned=sum(r['angle']>=135 for r in useful))
def band(a,l=8,u=16):return [r for r in a if l<=r['incoming']<u]
def combined(games):
    full=sum([g[0] for g in games],[]);primary=band(full)
    d=dict(funnel=dict(sum([g[1] for g in games],collections.Counter())),all=stats(full),primary=stats(primary),
        bands=[stats(band(full,x,y)) for x,y in ((4,8),(16,24),(24,32),(8.5,15.5))],
        games=[stats(band(g[0])) for g in games],actions=[stats(band(full,x,y)) for x,y in ((8,12),(12,16))])
    if 'clock' in full[0]:
        d['sb']=dict(maxclock=max(abs(r['clock']) for r in full),over10ms=sum(abs(r['clock'])>.01 for r in full),
            max_receipt_gap=max(r['gap'] for r in full),pressure=sum(r['pressure'] for r in primary),
            by_duration=stats([dict(r,delay=max(0,r['delay']+r['clock'])) if r['result'] else r for r in primary]),
            regular_ground=stats([r for r in primary if r.get('ground') and r['next_regular']]))
    else:
        d['team']=[stats([r for r in primary if r['team']==k]) for k in range(2)]
        d['fastKind']=dict(collections.Counter(r['first'] for r in primary if r['result']=='pass' and r['delay']<=.25+EPS))
    return d
def read_game(i,meta):
    data=(Path('/tmp/fmreview/real/ev')/(str(i)+'.json')).read_bytes()
    assert hashlib.sha256(data).hexdigest()==meta['checks'][str(i)]['sha256']
    return real(json.loads(data))
def read_sim(seed,arm,tape):
    if arm=='ground':
        p=D/'full/ground'/str(seed)
        data=gzip.decompress((p/'events.json.gz').read_bytes())
        h=json.loads((p/'summary.json').read_text())
        assert hashlib.sha256(data).hexdigest()==h['eventHash']
        return sim(json.loads(data))
    return sim(tape.events(seed,arm))
if __name__=='__main__':
    arm=sys.argv[1]
    if arm=='sb':
        meta=json.loads((D/'tempo-input.json').read_text())
        rows=json.loads((D.parents[1]/'Football-audit-fa0d8af/reference-matches.json').read_text())
        games=[read_game(i[0],meta) for i in rows]
        assert all(g[1]['all']==m[3] for g,m in zip(games,rows))
    else:
        tape=Tape()
        games=[read_sim(s,arm,tape) for s in SEEDS]
    result=combined(games)
    f=result['funnel'];print(arm,f,result['primary'])
    if arm=='sb':assert f['regular completed']==16776
    if arm in ('base','flip','swap'):assert f['all']=={'base':6466,'flip':6482,'swap':6423}[arm]
    with (D/('tempo-'+arm+'.json')).open('x') as wf:json.dump(result,wf,indent=2)
