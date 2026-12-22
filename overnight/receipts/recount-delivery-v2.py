'''Independent count derived from immutable match events. Does not import the research classifier.
Specific to the 128 regulation first-minute tapes with six seconds of follow-up.
Stops on the observed out events. Check every award against the following restart.
Also measures forwarding after restarting, time-to-acts and ambiguous outcomes.
'''
from pathlib import Path
import json,gzip,csv,hashlib,sys
from collections import Counter,defaultdict
from statistics import mean
p=Path(__file__).resolve().parent.parent/'delivery'
keys=lambda x:(x['file'],int(x['event']))
reader=list(csv.DictReader((p/'passes.csv').open()))
record={keys(d):d for d in reader if 9865500<=int(d['seed'])<=9865515}
assert len(record)==sum(9865500<=int(d['seed'])<=9865515 for d in reader)
out=[];mismatches=Counter();cases=[];opening=defaultdict(set);tapes={};stopchecks=Counter()
def groups(a,i):
    contacts = a[i+1:]
    while contacts:
        origin=contacts[0]['time']; k=1
        while k<len(contacts) and abs(contacts[k]['time']-origin)<=1e-9:k+=1
        yield contacts[:k]
        contacts=contacts[k:]
def cmp(key,old,new,kind):
    if old!=new:
        mismatches[kind]+=1
        if mismatches[kind]<4: cases.append([key,old,new,kind])
for f in sorted(p.glob('final-*/98655*.json.gz')):
    name=str(f.relative_to(p))
    raw=f.read_bytes();tapes[name]=hashlib.sha256(raw).hexdigest()
    t=json.loads(gzip.decompress(raw))
    s=t['seed'];opp=t['opponent'];arm=t['arm'];a=t['events']
    assert t['seconds']==60 and t['until']==66 and 9865500<=s<=9865515
    assert set(e['kind'] for e in a)<={'out','strike','restart','control','touch'}
    opening[s,opp].add(t['opening'])
    for i,e in enumerate(a):
        if e['time']>=60 or e['kind']!='strike' or e['action']!='pass':continue
        key=(name,i);r=record[key];squad=e['team'];who=e['player'];d=e['time']
        cm=int(t['direction'])*(-1 if squad else 1)
        assert r['passer']==who and float(r['time_s'])==d
        act=None;hitter=None;had_bad=False;award=None;last=None;first=None;conflict=False
        for group in groups(a,i):
            b=group[0]
            if b['time']-d>4+1e-9:break
            if b['kind'] in {'out','restart'}:
                restart=next((k for k in a[i+1:] if k['time']>=b['time'] if k['kind']=='restart'), None)
                award=restart['team'] if restart else 1-b['team']
                stopchecks[(b['kind'],b['team']==award)]+=1
                break
            if b['time']<=d+1e-9:continue
            feet=[k for k in group if k['kind'] in ('strike','touch')]
            controls=[k for k in group if k['kind']=='control']
            had_bad|=any(k['team']!=squad or k['player']==who for k in controls)
            if not feet:continue
            contenders={k['player'] for k in feet}
            if len(contenders)>1:
                last=None
                if first==None:first={'team':squad,'player':'contested'}
                if any(k['kind']=='strike' and k.get('requested',0)>0 and k.get('action') in {'pass','carry','shoot'} for k in feet):
                    conflict=True;break
                continue
            b=feet[0]
            if first is None:first=b
            if last is None or last['player']!=b['player']:hitter=b
            last=b
            if b['kind']=='strike' and b.get('requested',0)>0 and b.get('action') in {'pass','carry','shoot'}:
                act=b;break
        result='contest' if conflict else 'lost' if (act and act['team']!=squad) or (award!=None and award!=squad) else 'completed' if act and act['player']!=who and not had_bad else 'self' if act and act['player']==who else 'regain' if act else 'won' if award==squad else 'unresolved'
        progress=cm*(hitter['position']['x']-e['position']['x']) if result=='completed' else 0
        cmp(key,r['loss']=='True',result=='lost','loss')
        cmp(key,r['complete']=='True',result=='completed','complete')
        cmp(key,float(r['metres'] or 0),progress,'distance')
        cmp(key,r['act_player'] or None,act and act['player'],'action')
        out.append(dict(seed=s,opp=opp,team=squad,arm=arm,result=result,first_opponent=int(first!=None and first['team']!=squad),restarted=int(bool(e.get('fromRestart'))),metres=progress))
assert len(tapes)==128 and len(opening)==32 and len(set(map(len,opening.values())))==1 and max(map(len,opening.values()))==1
assert len(out)==len(record)
print('tapes, attempts, results',len(tapes),len(out),dict(Counter(o['result'] for o in out)))
print(dict(stopchecks));print('differences',dict(mismatches),cases[:5])
def table(minseed):
    panel={}
    for arm in ('reference','turf','forecast','both'):
        for opp in ('low','equal'):
            for side in (0,1):
                data=[o for o in out if o['seed']>=minseed and o['opp']==opp and o['arm']==arm and o['team']==side]
                panel[opp,str(side),arm]=dict(n=len(data),completed=sum(o['result']=='completed' for o in data),
                    loss=sum(o['result']=='lost' for o in data),unresolved=sum(o['result']=='unresolved' for o in data),
                    net=sum(o['metres'] for o in data)/(9865516-minseed),
                    first_opponent=sum(o['first_opponent'] for o in data),
                    first_opponent_lost=sum(o['first_opponent'] and o['result']=='lost' for o in data))
    return {'.'.join(k):v for k,v in panel.items()}
tabs={n:table(n) for n in [9865500,9865504]}
if len(sys.argv)>1:
    with Path(sys.argv[1]).open('x') as f:json.dump(dict(counts=Counter(o['result'] for o in out),tables=tabs,paths=tapes,mismatches=mismatches,examples=cases),f,indent=2)
if mismatches:raise SystemExit(1)
