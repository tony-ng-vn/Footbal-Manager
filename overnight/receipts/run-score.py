from runline import *
from runcheck import addrow,analyze
import gzip,hashlib
def audit(arm):
    suffix='' if arm=='base' else '-'+arm
    events=[]; observed=[]; nominated=[]
    for seed in [83167,2201,2202,2203,2204,2205]:
        v=json.loads((D/f'run-sim{seed}{suffix}.json').read_text())
        raw=(D/f'run-cues{seed}{suffix}.json.gz').read_bytes()
        assert hashlib.sha256(raw).hexdigest()==v['sha256'] and not v['truncated']
        group=json.loads(gzip.decompress(raw))
        assert group['digest']==json.loads((D/f'arrival-sim{seed}{suffix}.json').read_text())['audit']['match']['prefix']
        before=len(events)
        for r,h in zip(group['reads'],v['summary'],strict=True):
            assert h['actor']==r['actor'] and h['time']==r['time']
            seq=r['route']
            assert all(r['k']-8+j==a[0] for j,a in enumerate(seq))
            l=r['launch']
            pts=[complex(*seq[j][2:4]) for j in (0,8,-13,-5)]
            for rec,a,b in ((events,r['start'],r['end']),(observed,l['ball'],r['ballEnd'])):
                a,b=complex(*a),complex(*b)
                q=measure(a,b,*pts)
                impulse=complex(*l['aim'])
                q.update(time=r['time'])
                pre=dot(impulse-pts[1],(b-a)/abs(b-a))
                if rec is events:
                    assert abs(q['lead']-h['hitLead'])<1e-7 and abs(pre-h['aimLead'])<1e-7
                addrow(q,a,b,complex(*r['receiverEnd']),pts[1],r['time'],r['release'],True,intent=pre,named=h['same'])
                rec.append(q)
            if h['same']:
                m=dict(seed=seed,**h)
                if h['start']=='with':
                    u=complex(*r['end'])-complex(*r['start']);u/=abs(u);g=pts[1]
                    trace=[]
                    for frame in seq:
                        t,act,x,y,vx,vy,fa,j,k,ft,bAge,bx,by=frame
                        p=complex(x,y);w=complex(j,k);d=dot(complex(vx,vy),u)
                        trace.append([t,act,bAge,*[round(z,5) for z in (d,dot(p-g,u),dot(w-p,u),dot(w-g,u))]])
                    m['cue']=trace
                nominated.append(m)
        assert len(events)-before==v['event']['all']['count']
    cues=[m for m in nominated if 'cue'in m]
    data=dict(arm=arm,event=analyze(events),tracked=analyze(observed),
             starts=summarize(events),attested=sum(m['choice'] for m in nominated),
             table=['tick','action','ballAge','speed_along','position_along','request_from_self','request_from_release'],cases=cues)
    with (D/f'run-results-{arm}.json').open('x') as f:json.dump(data,f,indent=1,allow_nan=False)
    for k in ('all','both','named','sameway','aim_ahead','aim_close'):
        a=data['event'][k]
        print(arm,k,a['n'],'point',a['lead']['ahead'],a['lead']['behind'],'body',a['strain']['ahead'],a['strain']['behind'],'aim',a['intent']['ahead'],a['intent']['behind'])
if __name__=='__main__':
    for a in ('base','flip','swap'):audit(a)
