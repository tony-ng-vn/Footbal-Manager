"""Shared measurement for a one-second interval immediately after a pass."""
from math import ceil, floor, isfinite
from collections import Counter
from statistics import median
from pathlib import Path
from hashlib import sha256
import gzip, json
D=Path(__file__).resolve().parent
def digest(b):return sha256(b).hexdigest()
def read(f):return json.loads((D/f).read_bytes())
def rowkey(arm,s):return str(s)+('' if arm=='base' else '-'+arm)
def saved(f,out):
    with (D/(f+'.json.gz')).open('xb') as fp:
        fp.write(gzip.compress(json.dumps(out,separators=(',',':'),allow_nan=False).encode(),mtime=0))
def unz(f):return json.loads(gzip.decompress((D/f).read_bytes()))
def ok(q):return q is not None and isfinite(abs(q))
def dot(x,y):return (x*y.conjugate()).real
def convert(mm):
    lo=floor(mm)
    return (lo,0) if mm-lo<1e-8 else (lo+1,0) if lo+1-mm<1e-8 else (lo,mm-lo)
def mix(d,k,pid):
    i,f=convert(k)
    a=d[i][pid]
    if not f:return a
    b=d[i+1].get(pid)
    if not ok(b):return None
    return a+f*(b-a)
def allpos(d,k):
    i,f=convert(k)
    return {person:z for person,a in d[i].items() if ok(a) and ok(z:=mix(d,k,person))}
def decide(raw,radius=1.5,advance=2,native=False):
    if 'skip' in raw:return None
    k='nearAll' if native else 'near'
    return raw[k]<=radius+1e-10 and min(raw['ball'],raw['run'])>=advance-1e-10 and raw['dot']>0
def checkpath(d,t0,hz,id,delta=0):
    # d maps tick to a synchronized dictionary containing the ball and team/name keys.
    a=t0+(.2+delta)*hz
    b=t0+(1.2+delta)*hz
    i0,f0=convert(a);i1,f1=convert(b);hi=i1+int(f1>0)
    for tick in range(i0,hi+1):
        if tick not in d:return dict(skip='tail')
        k=d[tick]
        if isinstance(k,str):return dict(skip=k)
        if not ok(k.get(id)):return dict(skip='receiver')
        if not ok(k.get('ball')):return dict(skip='ball')
    for tick in range(i0+1,hi+1):
        for pid,limit in [(id,14),('ball',45)]:
            if abs(d[tick][pid]-d[tick-1][pid])*hz>limit+1e-8:return dict(skip='ball jump' if pid=='ball' else 'player jump')
    ts=[a+hz*j/5 for j in range(6)]
    raw=sorted(set(ts+[i for i in range(i0,hi+1) if a<i<b]))
    frames=[allpos(d,k) for k in ts]
    near=[abs(z['ball']-z[id]) for z in frames]
    pn=frames[-1][id]-frames[0][id]
    bn=frames[-1]['ball']-frames[0]['ball']
    def offsets(pos,other):
        return min([abs(pos['ball']-q)-abs(pos['ball']-pos[id]) for who,q in pos.items()
            if who not in (id,'ball') and (other is None or (who.split('-')[0]!=id.split('-')[0])==other)],default=1e4)
    return dict(run=abs(pn),ball=abs(bn),dot=dot(pn,bn),near=max(near),early=near[0],late=near[5],
            nearAll=max(abs(mix(d,k,'ball')-mix(d,k,id)) for k in raw),
            rangeMax=max(abs(mix(d,k,'ball')-frames[0]['ball']-(k-a)/hz*bn) for k in raw),
            closer=any(offsets(z,None)<-1e-8 for z in frames),
            rival=any(offsets(z,True)<-1e-8 for z in frames),
            missing22=any(len(z)!=23 for z in frames))
def make(overview,d,t0,hz,id,nextEvent,label):
    z={k:overview[k] for k in ('d','later','length','initial','start','end','strain','speed','n')}
    best=checkpath(d,t0,hz,id)
    z.update(best)
    z.update(label=label,earlyEvent=nextEvent,common=decide(best),negative=None)
    if 'skip' in best:return z
    v=allpos(d,t0)
    others=sorted((abs(p-v['ball']),w) for w,p in v.items() if w not in (id,'ball') and w.split('-')[0]==id.split('-')[0])
    if others:z.update(negative=decide(checkpath(d,t0,hz,others[0][1])))
    for k,x in [('before',-.08),('after',.08)]:z[k]=decide(checkpath(d,t0,hz,id,x))
    return z
def tests():
    def trial(hz,F=lambda z:z,path=lambda t:.7+3*t,run=lambda t:3*t):
        return {i:{'A-1':F(run(i/hz)+0j),'A-2':F(8j),'B-3':F(18j),'ball':F(path(i/hz)+0j)} for i in range(2*hz)}
    for hz in (20,25):
        t=3.185
        for F in (lambda z:z,lambda z:-z,lambda z:z.conjugate()+36+2j,lambda z:z*1j):
            d=trial(hz,F)
            q=checkpath(d,t,hz,'A-1')
            assert decide(q) and decide(q,native=True) and not q['rival']
            assert abs(q['near']-.7)<1e-8 and abs(q['run']-3)<1e-8 and q['rangeMax']<1e-8
            assert not decide(checkpath(d,t,hz,'A-2'))
            assert not decide(checkpath(trial(hz,F,lambda s:.7,lambda s:0),t,hz,'A-1'))
            assert not decide(checkpath(trial(hz,F,lambda s:.7+9*s),t,hz,'A-1'))
            apart=checkpath(trial(hz,F,lambda s:6-3*s),t,hz,'A-1')
            assert not decide(apart,radius=20)
            d[hz].pop('A-1')
            assert checkpath(d,t,hz,'A-1')['skip']=='receiver'
            d[hz]='period'
            assert checkpath(d,t,hz,'A-1')['skip']=='period'
        d=trial(hz)
        d[hz]['ball']+=5
        assert checkpath(d,t,hz,'A-1')['skip']=='ball jump'
        assert checkpath(d,hz,hz,'A-1')['skip']=='tail'
        # At an intermediate native sample between display times, move the ball away and back.
        j=round(.7*hz)
        d=trial(hz);d[j]['ball']+=1
        assert decide(checkpath(d,0,hz,'A-1')) and not decide(checkpath(d,0,hz,'A-1'),native=True)
    print('Both clocks, transformations, alternative, stationary, departing, opposing, missing, period, tail, jump and inter-sample tests passed')
if __name__=='__main__':tests()
