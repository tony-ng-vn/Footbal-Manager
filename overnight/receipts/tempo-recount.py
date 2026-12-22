"""Challenge by enumerating consecutive successful pass pairs rather than classifying each reception forward.
StatsBomb uses end-of-pass clock in ms rather than duration except the explicit clock check.
Simulation uses two adjacent releases in a filtered event stream.
No code imported from the first counter, and no archived data copied."""
import math,sys,json,gzip,zipfile,itertools,datetime
from pathlib import Path
D=Path(__file__).resolve().parent
def ms(e):
    t=datetime.time.fromisoformat(e['timestamp'])
    return (t.hour*3600+t.minute*60+t.second)*1000+t.microsecond//1000
def vec(a,b,game=False):
    sx,sy=(1,1) if game else (105/120,68/80)
    return complex((b[0]-a[0])*sx,(b[1]-a[1])*sy)
def across(x,y):
    deg=abs(math.degrees(math.atan2((y/x).imag,(y/x).real)))
    return 45<=deg<135
def pro():
    totals=[0,0,0,0];flagged=0
    for file in sorted(Path('/tmp/fmreview/real/ev').glob('*.json')):
        events=json.loads(file.read_bytes())
        cuts=[e for e in events if e['type']['id'] in (30,16)]
        receipts={e['id']:e for e in events if e['type']['id']==42}
        n=0
        for a,b in zip(cuts,cuts[1:]):
            if not (a['period']==b['period'] in (1,2) and a['possession']==b['possession']):continue
            if a['type']['id']!=30 or b['type']['id']!=30 or a['team']['id']!=b['team']['id']:continue
            h=a['pass'];k=b['pass']
            if a['play_pattern']['id']!=1 or b['play_pattern']['id']!=1:continue
            if any(p.get('type') or p['height']['id']!=1 for p in (h,k)): continue
            if h.get('outcome') or not h.get('recipient') or h['recipient']['id']!=b['player']['id'] or a['player']['id']==b['player']['id']:continue
            links=list(set(a.get('related_events',[])).intersection(receipts))
            if len(links)!=1:continue
            c=receipts[links[0]]
            if c.get('ball_receipt',{}).get('outcome') or c['period']!=a['period'] or c['player']['id']!=b['player']['id'] or c['team']['id']!=b['team']['id']:continue
            dt=ms(c)-ms(a);pause=ms(b)-ms(c)
            if pause<0 or pause>250 or dt<=0 or abs(dt-1000*a['duration'])>10.00001:continue
            x=vec(a['location'],h['end_location']);y=vec(b['location'],k['end_location'])
            if not 8<=abs(x)<16 or not 6<=1000*abs(x)/dt<14:continue
            totals[0]+=1
            if k.get('outcome') or not k.get('recipient') or k['recipient']['id']==b['player']['id'] or abs(y)<4:continue
            totals[1]+=1
            if not across(x,y):continue
            totals[2]+=1;n+=1
            if pause>0:totals[3]+=1
        flagged+=int(n>0)
    return totals,flagged
def replay(arm):
    totals=[0,0,0,0];flagged=0;unique=[]
    with zipfile.ZipFile(D.parents[1]/'Football-audit-fa0d8af/raw.zip') as z:
        for seed in (83167,2201,2202,2203,2204,2205):
            if arm=='ground':
                events=json.load(gzip.open(D/'full/ground'/str(seed)/'events.json.gz'))
            else:events=json.loads(z.read(f'runs/{seed}-{arm}-events.json'))
            n=0
            groups=[list(g) for t,g in itertools.groupby([e for e in events if e['kind']!='control'],key=lambda e:round(e['time'],8))]
            def active(g):return all(e['kind'] in ('touch','strike') for e in g) and len(set(e['player'] for e in g))==1
            cuts=[(i,e) for i,g in enumerate(groups) for e in g if e['kind']=='strike' and e['action'] in ('pass','shoot')]
            pt=lambda e:(e['position']['x'],e['position']['y'])
            for (i,a),(j,b) in zip(cuts,cuts[1:]):
                if i>=j or not active(groups[i]) or sum(e['kind']=='strike' for e in groups[i])!=1:continue
                if not i or any(e['kind'] not in ('strike','touch') for e in groups[i-1]):continue
                if a['action']!='pass' or b['action']!='pass':continue
                if a['team']!=b['team'] or a['player']==b['player']:continue
                c=groups[i+1][0]
                if any(not active(g) or g[0]['player']!=b['player'] for g in groups[i+1:j+1]):continue
                pause=b['time']-c['time'];duration=c['time']-a['time']
                if pause>.25000001 or int(a['time']//2700)!=int(b['time']//2700):continue
                x=vec(pt(a),pt(c),True)
                if not 8<=abs(x)<16 or not 6<=abs(x)/duration<14:continue
                totals[0]+=1
                if j+1==len(groups) or not active(groups[j+1]):continue
                d=groups[j+1][0]
                if d['team']!=b['team'] or d['player']==b['player']:continue
                y=vec(pt(b),pt(d),True)
                if abs(y)<4:continue
                totals[1]+=1
                if not across(x,y):continue
                totals[2]+=1;n+=1
                if pause>0:totals[3]+=1
                unique.append(dict(seed=seed,pass_at=a['time'],receive_at=c['time'],next_at=b['time'],receive2_at=d['time'],
                    actors=[e['player'] for e in (a,b,d)],points=[pt(e) for e in (a,c,b,d)]))
            flagged+=int(n>0)
    return totals,flagged,unique
a=json.loads((D/'tempo-challenge-sb.json').read_text());checks={}
for arm in ('base','flip','swap','ground','sb'):
    t=pro() if arm=='sb' else replay(arm)
    b=a[arm];q=b['groups']['faster']
    target=[q[k] for k in ['rapid','delivered','across','acrossnonzero']]
    print(arm,t[:2],target)
    assert t[0]==target
    assert t[1]==sum(r['across']>0 for r in b['games'])
    checks[arm]=t
with (D/'tempo-recount.json').open('x') as f:json.dump(checks,f,indent=2)
