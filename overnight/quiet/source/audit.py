"""Recount passes from ordered impulses. Only use time to check decisionTick, not to label commands."""
from seal import *
from collections import Counter
from math import hypot, isfinite
from copy import deepcopy
import sys
EPS=1e-9
PHYSICAL=('strike','touch')
def actor_x(e):
    return e['position']['x']*(1-2*e['team'])*(1 if e['decisionTick']<54000 else -1)
def radius(e):
    return hypot(52.5-actor_x(e), e['position']['y'])
def box(e):
    return actor_x(e)>=36 and abs(e['position']['y'])<=20.16
def next_impact(es,i):
    a=es[i]; t=a['time']
    first=i
    while first>0 and abs(es[first-1]['time']-t)<=EPS:first-=1
    j=first
    while j<len(es) and es[j]['time']<=t+EPS:
        if es[j]['kind'] in PHYSICAL and es[j]['team']!=a['team']:return 'mixed',None
        j+=1
    cut=2700 if a['decisionTick']<54000 else 5400
    while j<len(es):
        now=es[j]['time']
        if now>t+4+EPS or now>=cut and cut==2700:return 'expired',None
        k=j+1
        while k<len(es) and abs(es[k]['time']-now)<=EPS:k+=1
        hits=[n for n in range(j,k) if es[n]['kind'] in PHYSICAL]
        if hits:
            ids={es[n]['player'] for n in hits}
            if len({es[n]['team'] for n in hits})>1:return 'mixed',None
            if es[hits[0]]['team']!=a['team']:return 'opp',hits[0]
            if len(ids)>1:return 'joint',None
            return ('self' if a['player'] in ids else 'mate'),hits[0]
        if any(v['kind']!='control' for v in es[j:k]):return 'stopped',None
        j=k
    return 'end',None
def in_window(t,tick):
    return type(tick)==int and 0<=tick<108000 and tick/20-EPS<=t<=(tick+1)/20+EPS
def measure(g):
    es=g['events'];s=g['summary'];ref=g['ref']['metrics'];f=g['fixture']
    p=[t['plan'] for t in deepcopy(f['teams'])]
    cooldown=[0,0]
    for ch in g['changes']:
        j=ch['team'];key=ch['key'];t=ch['tick']
        assert key in ['line','support'] and t%20==0 and cooldown[j]<=t<=108000
        assert ch['before']==p[j][key] and ch['cooldownUntil']==t+1200
        p[j][key]=ch['after'];cooldown[j]=t+1200
    starts=[(e['time'],e['team']) for e in es if e['kind']=='restart' and e['restart']=='kickoff' and e['time'] in (0,2700)]
    assert starts==[(0,f['opening']),(2700,1-f['opening'])]
    sides=[Counter(),Counter()]
    closest=[None,None];entries=[];shots=[];periods=[Counter(),Counter()]
    sealed_counts={};counts=Counter();pending=True;phase=0
    for i,e in enumerate(es):
        j=e['team'];c=sides[j];k=e['kind'];t=e['time']
        assert 0<=t<=5400 and (not i or es[i-1]['time']<=t+EPS)
        assert all(isfinite(u) for u in e['position'].values())
        label=e['action'] if k=='strike' else k+('-'+e['restart'] if 'restart' in e else '')
        sealed_counts.setdefault(label,[0,0])[j]+=1
        if k=='control':
            assert abs(t*120-round(t*120))<1e-7
            continue
        if k not in PHYSICAL:
            if k=='restart':
                assert abs(t*20-round(t*20))<1e-7
                if t==2700 and e['restart']=='kickoff':phase=1
            if k=='goal': c['goals']+=1
            pending=True
            continue
        tick=e['decisionTick']
        assert in_window(t,tick) and phase==int(tick>=54000)
        counts['physical']+=1
        counts['shiftedTwoTicksAccepted']+=int(in_window(t,tick+2))
        counts['floorDiffers']+=int(int(t*20)!=tick)
        periods[phase]['physical']+=1
        op=not pending;pending=False
        if op:
            if closest[j] is None or radius(e)<closest[j]['range']:
                closest[j]=dict(index=i,range=radius(e),event=e)
            c['boxContacts']+=int(box(e));c['closeContacts']+=int(radius(e)<=20)
            if k=='strike' and box(e):c['boxStrikes']+=1;c['box:'+e['action']]+=1
        if k=='touch':
            if e['action']=='shoot': c['passiveWithShotCommand']+=1
            continue
        if e['action']=='shoot':
            c['shoot']+=1;periods[phase]['shoot']+=1;shots.append(i)
            continue
        if e['action']!='pass':
            if e['action']!='carry':c['otherStrikeLabel']+=1
            continue
        c['pass']+=1;periods[phase]['pass']+=1
        tag,q=next_impact(es,i)
        c['first:'+tag]+=1
        if not op:continue
        c['openPass']+=1
        x=actor_x(e);mid=-17.5<=x<17.5
        c['midAttempt']+=int(mid)
        if tag!='mate':continue
        b=es[q];end=actor_x(b)
        assert b['team']==j and b['player']!=e['player'] and 0<b['time']-t<=4+EPS
        c['openMate']+=1;c['mateIntoBox']+=int(box(b));c['midMate']+=int(mid)
        if end<17.5:continue
        c['mateIntoThird']+=1
        if not mid:
            c['fromOwnThird' if x< -17.5 else 'withinThird']+=1
            continue
        c['entry']+=1;c['entryClose']+=int(radius(b)<=20);c['entryBox']+=int(box(b))
        periods[phase]['entry']+=1
        follow='unresolved'
        for v in es[q:]:
            if v['time']>b['time']+4+EPS:break
            if v['kind'] not in ('strike','control','touch'):follow='break';break
            if v['kind'] in ('strike','control'):
                follow=('recipient' if v['player']==b['player'] else 'mate' if v['team']==j else 'opponent')+'-'+v['kind']
                break
        c['follow:'+follow]+=1
        entries.append(dict(release=i,arrival=q,team=j,player=b['player'],t=b['time'],x=end,y=b['position']['y'],range=radius(b),follow=follow))
    assert counts['shiftedTwoTicksAccepted']==0 and counts['physical']>0
    assert sealed_counts==s['counts']
    for key in ['pass','shoot','goals','openPass','openMate','first:opp','mateIntoThird','mateIntoBox','boxStrikes']:
        assert [c[key] for c in sides]==ref[key],key
    assert [c['goals'] for c in sides]==s['score']
    territory=read(P/'territory-3.json')['groups'][2]['games'][str(g['seed'])][g['arm']]['out']
    for j,c in enumerate(sides):
        assert [c[k] for k in ('entry','midAttempt','midMate')]==[territory[j][0][k] for k in ('entry','attempt','mate')]
    return dict(seed=g['seed'],mode=g['arm'],events=len(es),changes=len(g['changes']),score=s['score'],clock=counts,
        halves=periods,sides=sides,entryRows=entries,closestOpen=closest,shotIndices=shots,
        hashes=dict(event=s['eventHash'],coach=s['coachHash'],final=s['finalHash'],path=g['passed']['path'],frame=g['extra']['frameHash'],
                    runner=g['passed']['runner'],source=g['passed']['source'],files=g['passed']['hashes'],manifest=digest(g['d']/'passed.json')))
def compare():
    a,b=load('index'),load('comparison')
    copy=deepcopy(a['fixture']);x,y=(t['plan'] for t in copy['teams'])
    assert (x['direct'],y['direct'])==(.32,.65)
    x['direct'],y['direct']=y['direct'],x['direct']
    assert copy==b['fixture'] and a['passed']['start']==b['passed']['start']
    return dict(directOnly=True,startsEqual=True,index=[.32,.65],comparison=[.65,.32])
if __name__=='__main__':
    name=sys.argv[1]
    with snapshot() as w:
        record=measure(load(name))
        if name=='comparison':record['pair']=compare()
        print({k:record[k] for k in ('events','changes','clock','score','halves','sides')})
        print(record['closestOpen'])
        save(name+'-events.json',record)
