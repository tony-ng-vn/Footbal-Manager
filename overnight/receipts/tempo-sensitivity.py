"""Tighter controls after seeing a >5s slow 'immediate' simulator reception. No new starts."""
import collections,sys,json,math
from tempo import read_game,read_sim,D,SEEDS,Tape,band,stats
def points(rows,real):
    p=[r for r in rows if r['result']=='pass']
    v=[r for r in p if not real or r['ground'] and r['next_regular']]
    a=[r for r in v if r['delay']<=.25+1e-8]
    b=[r for r in a if r['delivered'] and r['outgoing']>=4]
    c=[r for r in b if 45<=r['angle']<135]
    z=[r for r in c if r['delay']>1e-8]
    base=stats(rows)
    return dict(n=len(rows),p=len(p),same_height=len(v),fast=base['rapid'],rapid=len(a),delivered=len(b),across=len(c),acrossnonzero=len(z),
        nonzero=sum(1e-8<r['delay']<=.25000001 for r in v), no_zeros=sum(r['delay']>1e-8 for r in v),
        fast01=sum(r['delay']<=.10000001 for r in v),fast05=sum(r['delay']<=.50000001 for r in v),
        release_under2=sum(r['delta']<2.00000001 for r in v),release_under15=sum(r['delta']<1.50000001 for r in v),
        rapid_nonreturn=sum(r['angle']<135 for r in b),next=base['next'],duration=base['lag'])
def score(games,sb):
    b=band(sum([g[0] for g in games],[]))
    good=lambda r: r['travel']>.0001 and 6<=r['incoming']/r['travel']<14 and (not sb or abs(r['clock'])<=.01)
    bins={'primary':b,'faster':[r for r in b if good(r)],'under_two_s':[r for r in b if 0<r['travel']<=2],
        'up_to_four_s':[r for r in b if 0<r['travel']<=4],'inner':[r for r in band(b,8.5,15.5) if good(r)]}
    for lo,hi in [(4,6),(6,8),(8,10),(10,12),(12,14),(14,16)]:
        bins[f'v{lo}']=[r for r in b if r['travel']>0 and lo<=r['incoming']/r['travel']<hi]
    return dict(groups={k:points(vals,sb) for k,vals in bins.items()},games=[points([r for r in band(g[0]) if good(r)],sb) for g in games])
t=Tape()
meta=json.loads((D/'tempo-input.json').read_text())
report={}
for arm in sys.argv[1:]:
    if arm=='sb':games=[read_game(i,meta) for i in meta['checks']]
    else:games=[read_sim(i,arm,t) for i in SEEDS]
    report[arm]=score(games,arm=='sb')
    print(arm,report[arm]['groups']['faster'])
    ref=json.loads((D/f'tempo-{arm}.json').read_text())['primary']
    assert report[arm]['groups']['primary']['fast']==ref['rapid']
out=D/('tempo-challenge-'+sys.argv[1]+'.json')
with out.open('x') as f:json.dump(report,f,indent=1)
