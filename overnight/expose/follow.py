"""Read-only review of displacement, actor switches and disposition after the booked window."""
import gzip, json, math, sys
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parent
get = lambda block: json.loads(gzip.decompress((root / (block+'.json.gz')).read_bytes()))['rows']
p = [r for block in ['crossA','crossB','live'] for r in get(block)]
hits = lambda e:e['kind'] in ('touch','strike')
dead = lambda e:e['kind'] in ('goal','out','restart','second-touch','offside')
def entry(e):
    return e and [e.get('player'),e.get('action'),e['kind'],e['time'],e.get('chosenAt')]

def trace(a):
    detail = a['detail']
    first = a['first']
    seq = [e for e in detail['events'] if e['time'] > first['time']+1e-8]
    our = 'home-9'
    interrupt = next((e for e in seq if dead(e) or hits(e) and e['player'] != our),None)
    kept = seq[:seq.index(interrupt)] if interrupt else seq
    # Continue the same actor only up to the first different touch or stop.
    act = next((e for e in kept if e['kind']=='strike' and e['player']==our and
        e.get('chosenAt',-1)/20>first['time']+1e-8 and e['requested']>0 and
        e['command']==e['action'] and e['loaded']>0),None) if a['received'] else None
    control = next((e for e in kept if e['kind']=='control' and e['player']==our),None) if a['received'] else None
    nextPlay = [e for e in seq if act and e['time']>act['time']+1e-8]
    nextTouch = next((e for e in nextPlay if hits(e) or dead(e)),None)
    if nextTouch: assert len({e.get('player') for e in nextPlay if (hits(e) or dead(e)) and abs(e['time']-nextTouch['time'])<=1e-8}) == 1
    if a['action']: assert entry(nextTouch)[:4] == entry(detail['nextAfterAction'])[:4]
    retired = [e for e in nextPlay if e['kind']=='control']
    firstController = next((e for e in seq if e['kind']=='control'),None)
    d = lambda e:e['time']-first['time'] if e else None
    if a['received']:
        assert a['action']==bool(act and d(act)<=1.5+1e-8)
        assert a['control']==bool(control and d(control)<=1.5+1e-8)
    bump = detail['bumpAfterCut']
    assert not bump or bump['step']/120 >= first['time']
    return dict(first=entry(first),nearestAtDecision=detail['nearest'],
        firstController=entry(firstController),firstNewAction=entry(act),actionDelay=d(act),controlDelay=d(control),
        nextTouchOrStop=entry(nextTouch),nextControlAfterAction=entry(retired[0]) if retired else None,
        firstOtherOrStop=entry(interrupt),bump=bump,atFive=a['final']['control'])

def label(r):
    c=r['config']
    return [c['seed'],c['opponent'],'reversed' if c['reversed'] else 'normal']

def teamOf(e):
    if not e: return None
    return e[0].split('-')[0]

def first(r):
    return (r['fixed']['response'] or {}).get('first')

def newer_rivals(r):
    return {e['id']:e for e in r['fixed']['detail']['sight']['privateRivals'] if e['age']==0}

def differs(a,b):
    return math.hypot(a['x']-b['x'],a['y']-b['y'])>0

paired = [r for r in p if r['cut'] and r['sameKick'] and r['prefix']['physical']]
results = [dict(case=label(r),old=trace(r['old']),fixed=trace(r['fixed'])) for r in paired]
disposition = {}
for arm in ['old','fixed']:
    rec = [q[arm] for q in results if q[arm]['first'][0]=='home-9']
    picks = [q['nextTouchOrStop'] for q in rec]
    disposition[arm]=dict(receipts=len(rec),acted=sum(bool(q['firstNewAction']) for q in rec),
      subsequentContact=Counter(teamOf(e) or 'none' for e in picks),
      lastActive=Counter(q['atFive'] or 'none' for q in rec),
      afterFirst=Counter((q['firstController'] or ['none'])[0] for q in [r[arm] for r in results if r[arm]['first'][0]=='away-6']))
comparisons = []
differentFirst = []
for a,b in zip(p[0::4]+p[1::4],p[2::4]+p[3::4]):
    assert label(a)[::2]==label(b)[::2] and a['opening']==b['opening']
    if first(a)!=first(b): differentFirst.append([label(a),first(a),first(b)])
    if not (a in paired and b in paired): continue
    va,vb=newer_rivals(a),newer_rivals(b)
    comparisons.append(dict(seed=label(a)[0],direction=label(a)[2],firstTick=[a['cut']['tick'],b['cut']['tick']],
       bothVisible=sorted(va.keys() & vb.keys()),differentPosition=sorted(k for k in va.keys() & vb.keys() if differs(va[k],vb[k])),
       sameTeammateKick=a['fixed']['launch']==b['fixed']['launch']))
out=dict(pairs=results,disposition=disposition,planChallenge=comparisons,differentFirstAcrossPlans=differentFirst)
s=json.dumps(out,indent=2)+'\n'
path=root/'follow.json'
if '--check' in sys.argv: assert path.read_text()==s
else: path.write_text(s)
print('All physically different pairs',len(paired))
print('Subsequent outcomes through five seconds',json.dumps(disposition))
print('Shared qualifying contexts with different visible positions',sum(bool(q['differentPosition']) for q in comparisons),'of',len(comparisons))
print('Changed first actors between plans',json.dumps(differentFirst))
