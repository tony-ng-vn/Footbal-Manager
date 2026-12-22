"""Use event positions alone as a sensitivity test on movement after a pass."""
from afterplay import *
import tempo, sys
def compare(games,arm):
 assert tempo.combined(games)==read('tempo-'+arm+'.json')
 def items(game):
    for a in game[0]:
        if abs(a.get('clock',0))>.01+1e-8:continue
        if not (8<=a['incoming']<=16 and a['travel']>0 and 6<=a['incoming']/a['travel']<=14):continue
        yield a
 def describe(group):
    rows=[q for g in group for q in items(g)]
    end=Counter()
    for q in rows:
        delay=q['delay']
        tag='noFollowup' if delay is None else ('immediate' if delay<.25-1e-9 else 'quick' if delay<1.2-1e-9 else 'typical' if delay<=2.4+1e-9 else 'later')
        end[tag]+=1
    def band(lo,hi,subset=lambda r:True,include=True):
        rr=[v for v in rows if v['delay'] is not None and lo-1e-9<=v['delay'] and ((v['delay']<=hi+1e-9) if include else (v['delay']<hi-1e-9)) and subset(v)]
        pace=[r['moves']/r['delay'] for r in rr]
        return dict(n=len(rr),gt2=sum(p>=2 for p in pace),gt3=sum(p>=3 for p in pace),median=median(pace) if rr else None,
                    over10=sum(p>10 for p in pace),shots=sum(r['result'] in ('shot','shoot') for r in rr))
    z=dict(n=len(rows),timing=end,main=band(1.2,2.4),short=band(1.2,1.8,include=False),long=band(1.8,2.4),wide=band(.8,3),
            low=band(1.2,2.4,lambda q:q['incoming']<12),high=band(1.2,2.4,lambda q:q['incoming']>=12))
    assert z['main']['n']==z['timing']['typical']==z['short']['n']+z['long']['n']
    return z
 return dict(overall=describe(games),bygame=[describe([g]) for g in games])
def analyse(arm):
 if arm=='sb':
    meta=read('tempo-input.json')
    sel=json.loads((D.parents[1]/'Football-audit-fa0d8af/reference-matches.json').read_bytes())
    games=[tempo.read_game(i[0],meta) for i in sel]
    assert len(games)==60
 else:
    tape=tempo.Tape()
    games=[tempo.read_sim(s,arm,tape) for s in tempo.SEEDS]
 return compare(games,arm)
if __name__=='__main__':
 out={}
 for arm in sys.argv[1:]:
    assert arm in ('sb','base','flip','swap','ground')
    out[arm]=analyse(arm)
    v=out[arm]['overall']
    print(arm,v['n'],v['timing'],v['main'],[round(v[x]['median'],2) if v[x]['n'] else None for x in ['short','long','wide']],flush=True)
 name=D/('after-actions-'+'-'.join(sys.argv[1:])+'.json')
 with name.open('x') as f:json.dump(out,f,indent=1)
