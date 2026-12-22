"""Independent conservation identities for a recorded trial. No replay code imported."""
import sys,csv,gzip,json,math,hashlib
from pathlib import Path
from collections import defaultdict,Counter
import numpy as np
D=Path(__file__).resolve().parent;T=D.parent/'timing';P=T/'frozen'
M=.43;F=2.5;R=.11;I=2/3*M*R**2;DT=1/120
vec=lambda d:np.array([d['x'],d['y'],d['z']],float)
norm=np.linalg.norm
def readings(run):
    assert abs(run['dt']-DT)<1e-12
    for i,c in enumerate(run['impacts']):
        side=run['order'].index(c['side'])
        k=c['k'];u=c['fraction'];part=c['part']
        assert c['tick']==k//6 and c['substep']==k%6 and 0<=u<=1 and abs(c['time']-(k+u)*DT)<1e-9
        a,b=[vec(row['boots'][side][part]) for row in run['frames'][k:k+2]]
        g=a+u*(b-a)
        p=vec(c['incident']['position'])+np.array([0.,0.,R])
        n=vec(c['normal'])
        assert abs(norm(n)-1.)<1e-10
        foot=(b-a)/DT
        before,after=[(vec(c[q]['velocity']),vec(c[q]['spin'])) for q in ('incident','outgoing')]
        v,w=before;v1,w1=after
        j=M*(v1-v);new=foot-j/F
        closing=n@(foot-v)
        jn=j@n
        tangent=j-jn*n
        arm=-R*n
        ball_gain=.5*(M*(v1@v1-v@v)+I*(w1@w1-w@w))
        energy=ball_gain+.5*F*(new@new-foot@foot)
        d=p-g;gap=(norm(d)-R-.055)*1000
        assert abs(gap-1000*c['gap'])<1e-8
        label=[run['group'],run['key'],run['arm'],run['side'],i]
        yield dict(key=label,relative=float(closing),foot_error=float(norm(foot-vec(c['velocity']))),
                time=c['time'],rest_error=abs(float((v1-new)@n-.65*closing)),
                friction_excess=float(norm(tangent)-.45*jn),spin_error=float(norm(I*(w1-w)-np.cross(arm,j))),
                energy_J=float(energy),ball_gain_J=float(ball_gain),effective_recoil=float(norm(j/F)),
                abs_gap_mm=float(abs(gap)),gap_mm=float(gap),normal_error=float(norm(n-d/norm(d))))
def count():
    rows=list(csv.DictReader((T/'all-exits.csv').open()))
    index={(r['group'],r['key'],r['arm'],r['side']):r for r in rows}
    assert len(rows)==len(index)==1332
    paired={}
    for label in sorted(set(r['group'] for r in rows)):
        ref=json.loads((P/(label+'.json')).read_text())
        for field in ('credit','sustained'):
            pairs={}
            for arm in ('stride','fixed','chosen'):
                p=[r for r in rows if r['arm']==arm and r['group']==label]
                assert len(p)==ref[arm]['n'] and sum(int(r[field]) for r in p)==ref[arm][field]
                pairs[arm]={r['key'] for r in p if r['side']=='Right' and int(r[field]) and int(index[label,r['key'],arm,'Left'][field])}
            a=pairs['chosen'];b=pairs['fixed']
            if field=='credit':
                assert len(a)==ref['chosen']['paired']
                assert {str(k) for k in ref['vsFixedPairs']['gained']}==a-b
                assert {str(k) for k in ref['vsFixedPairs']['lost']}==b-a
            paired[label+'-'+field]=dict(fixed=len(b),chosen=len(a),gain=len(a-b),lost=len(b-a))
    return paired
tapes=[]
for file in ['segments','edge-segments']:
    tapes.extend(map(json.loads,gzip.open(P/(file+'.jsonl.gz'))))
assert len(tapes)==42
e=[r for t in tapes for r in readings(t)]
w={name:max(e,key=lambda d:d[name]) for name in e[0] if name not in ('key','time')}
extra={k:w[k]['key'] for k in ['abs_gap_mm','foot_error','energy_J','effective_recoil','normal_error','ball_gain_J']}
report=dict(rows=count(),recordings=len(tapes),impacts=len(e),second_or_later=sum(r['key'][-1]>0 for r in e),
    maxima={k:v[k] for k,v in w.items()},examples=extra,min_closing=min(r['relative'] for r in e),
    over2mm=[r for r in e if r['abs_gap_mm']>2],failures=[r for r in e if r['foot_error']>1e-5 or r['relative']<=0 or r['energy_J']>1e-6 or max(r[k] for k in ('spin_error','friction_excess','rest_error'))>1e-6])
print(len(e),report['second_or_later'],'later',len(report['over2mm']),'over2mm',len(report['failures']),'failed',report['maxima'],report['rows'])
if len(sys.argv)>1:
    with Path(sys.argv[1]).open('x') as f:json.dump(report,f,indent=2)
assert not report['failures']
