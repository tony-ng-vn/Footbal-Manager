"""Recount paired decisions and check physical histories in the rendered cases."""
from pathlib import Path
from collections import Counter
import hashlib,json,math,gzip,sys
d=Path(__file__).resolve().parent
r=d.parent/'redirect'
def get(name):
    b=(r/name).read_bytes()
    digests[name]=hashlib.sha256(b).hexdigest()
    return json.loads(gzip.decompress(b) if name.endswith('.gz') else b)
def xy(a):return complex(a['x'],a['y'])
def angle(a,b):return math.degrees(math.acos(max(-1,min(1,(a*b.conjugate()).real/abs(a)/abs(b)))))
digests={}
tally=Counter()
aggregate={}
for panel in ('validate-stock-load','validate-low-load','confirm-stock-load','confirm-low-load'):
    source=get(panel+'.json')['pairs']
    t=Counter()
    for ex in source:
        if ex['restart']:continue
        a=ex['base'];b=ex.get('alt') or a
        assert not a.get('redirected')
        if b.get('redirected'):
            assert b['received']
            t['retainedOnward']+=bool(b['retained'] and b['followUp']=='us')
            t['withoutOutcome']+=bool(not b['retained'] and b['followUp']=='unknown' and b.get('next') is None)
        t['feeds']+=1
        for k in ('received','redirected','lost','loss7','lostControl','opponent7'):
            x,y=bool(a.get(k)),bool(b.get(k))
            t[k+'0']+=x;t[k+'1']+=y
            t[k+'new']+=y and not x
            t[k+'gone']+=x and not y
    tally.update(t);aggregate[panel]=dict(t)
assert [tally[k] for k in ['feeds','received0','received1','redirected1','lost0','lost1','lostnew','lostgone','loss70','loss71']]==[218,131,121,9,62,71,11,2,68,79]
assert (tally['retainedOnward'],tally['withoutOutcome'])==(8,1)
clips=[]
for fname in ('archive-gain','archive-interception','confirm-gain','confirm-loss'):
    a=get(fname+'.json.gz')
    assert a['hz']==20 and a['stepRate']==120
    ids=[i['id'] for i in a['roster']]
    assert len(set(ids))==len(ids)==22
    j=ids.index(a['receiver'])
    first=a['start'];cut=a['changedTick'];end=a['end']
    A,B=a['control'],a['intervention']
    assert A['frames']!=B['frames']
    for p in (A,B):
        assert len(p['frames'])==end-first+1
        for i,f in enumerate(p['frames'],first):
            assert len(f['players'])==22 and i==f['tick'] and abs(i/20-f['t'])<1e-9
        assert p['events'][0]['player']==a['source'] and p['events'][0]['time']==a['feed']['at']
        for event in p['events']:
            if not event.get('c'):continue
            c=event['c']
            assert abs((c['step']+c['fraction'])/120-event['time'])<1e-11
            assert c['substep']==c['step']%6 and c['tick']==c['step']//6
    assert A['events'][0]==B['events'][0]
    for i in range(first,cut+1):
        u,v=A['frames'][i-first],B['frames'][i-first]
        assert u['ball']==v['ball']
        # The command can change at the last observation. Its inputs cannot.
        for h in range(len(ids)):
            x,y=u['players'][h],v['players'][h]
            assert (x==y if i<cut or h!=j else x[:10]==y[:10])
    u=A['frames'][cut-first];v=B['frames'][cut-first]
    assert u['request']!=v['request']
    firstA=next(e for e in A['events'][1:] if e['kind'] in ('touch','strike'))
    firstB=next(e for e in B['events'][1:] if e['kind'] in ('touch','strike'))
    assert firstA['player']==a['receiver']
    rel=dict(case=fname,fromTick=first,commonThrough=cut,toTick=end,player=a['receiver'],wouldPlay=firstA['time'],first=firstB['player'],when=firstB['time'])
    if fname=='confirm-loss':
        assert firstB['player']=='away-8'
        assert not any(e.get('player')=='home-6' and e['kind'] in ('touch','strike') and e['time']<=firstB['time'] for e in B['events'])
    else:
        c=firstB['c']
        assert firstB['player']==a['receiver'] and firstB['kind']=='strike' and firstB['action']=='pass' and firstB['commanded'] and c['swing']>0
        onward=next(e for e in B['events'] if e['time']>firstB['time'] and e['kind'] in ('touch','strike'))
        assert (onward['player']==a['target'])==fname.endswith('gain')
        inc,out=xy(c['incident']),xy(c['exit'])
        rel.update(incoming=abs(inc),outgoing=abs(out),delta=angle(inc,out),distance=abs(xy(onward['position'])-xy(firstB['position'])),actualNext=onward['player'],nextTime=onward['time'])
    clips.append(rel)
report=dict(digests=digests,pairs=dict(tally),parts=aggregate,clips=clips)
if '--save' in sys.argv:
    with (d/'relay-check.json').open('x') as f:json.dump(report,f,indent=1);f.write('\n')
else:assert report==json.loads((d/'relay-check.json').read_text())
print(tally['feeds'],[(v['case'],v['player'],v['first'],v.get('actualNext',''),round(v.get('delta',0),2)) for v in clips])
