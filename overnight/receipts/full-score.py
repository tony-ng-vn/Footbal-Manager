"""Aggregate independent event and path observations from six complete match records, historical or measured."""
import gzip,zipfile,json,hashlib,sys,runpy
from pathlib import Path
import numpy as np
import pace,retention
from collections import Counter,defaultdict,deque
from statistics import mean
E=Path(__file__).resolve().parent
estimate2=runpy.run_path(str(E/'pace-pressure.py'))['summarize']
def sha(data):return hashlib.sha256(data).hexdigest()
def read(p):return json.loads(p.read_bytes())
def bursts(events):
    count=[]
    touches=deque(); last=-1; maxgroup=0
    for e in events:
        if e['kind'] not in ('touch','strike'):continue
        t=e['time'];touches.append(e)
        while touches and touches[0]['time']<t-.1:touches.popleft()
        maxgroup=max(maxgroup,len(touches))
        if len(touches)<5:continue
        start=touches[0]['time']
        if start>last:
            count.append(dict(start=start,peak=0))
        rec=count[-1];last=rec['end']=t
        if rec['peak']<len(touches):
            rec.update(peak=len(touches),when=t,players=sorted({b['player'] for b in touches}),strikes=sum(b['kind']=='strike' for b in touches),
                       span=t-touches[0]['time'],travel=sum(np.hypot(b['position']['x']-a['position']['x'],b['position']['y']-a['position']['y']) for a,b in zip(touches,list(touches)[1:])))
    return maxgroup,count
def table(variant):
    games={}
    with zipfile.ZipFile(pace.archive) as z:
        for seed in retention.SEEDS:
            def ref(name):return z.read(f"runs/{seed}-base-{name}.json")
            if variant=='reference':
                s=json.loads(ref('summary')); ev=ref('events'); pos=ref('paths')
                assert s['eventHash']==archived[seed]['eventHash'] and s['finalHash']==archived[seed]['finalHash'] and s['coachHash']==archived[seed]['coachHash']
            else:
                root=E/'full'/variant/str(seed)
                passed=read(root/'passed.json'); recipe=read(root/'manifest.json')
                assert recipe['manifest']==sha((E/('full-'+variant+'.json')).read_bytes())
                assert recipe['probe']==sha((E/'match-check.mjs').read_bytes())
                s=read(root/'summary.json'); ev=gzip.decompress((root/'events.json.gz').read_bytes());pos=gzip.decompress((root/'paths.json.gz').read_bytes())
                assert sha(pos)==passed['path_sha256']
            assert sha(ev)==s['eventHash'] and s['tick']==108000 and s['seed']==seed
            evs=json.loads(ev); x=np.array(json.loads(pos)); y=np.array(json.loads(ref('paths')))
            assert len(evs)==s['events'] and len(x)==s['samples']
            common,i,j=np.intersect1d(x[:,0],y[:,0],return_indices=True)
            assert len(common)>=4500
            dist0=np.linalg.norm(x[i,1:3]-y[j,1:3],axis=1)
            dist1=np.max(np.linalg.norm((x[i,3:]-y[j,3:]).reshape(len(i),22,2),axis=2),axis=1)
            compare={label:{str(k):next((int(t) for t,d in zip(common,v) if d>k),None) for k in [0,.001,.1,1,5]} for label,v in [('ball',dist0),('actor',dist1)]}
            orig=json.loads(ref('events'))
            identity=lambda e:tuple(e.get(k) for k in ('kind','team','player','action','restart'))
            first=next((j for j,(a,b) in enumerate(zip(orig,evs)) if identity(a)!=identity(b)),None)
            if first is not None:
                compare['event']=dict(index=first,before=orig[first],after=evs[first])
            observed_bursts,sequences=bursts(evs)
            assert observed_bursts==s['run'][0]
            audit=retention.summary(list(retention.account(evs)))
            inp=(x[:,0],x[:,0]>=2700,x[:,3:].reshape(len(x),22,2)[:,[j for j in range(22) if j%11]],x[:,1:3])
            p=pace.estimate(*inp); q=estimate2(*inp)
            assert q['leg1-mix0']['raw']==p['clear']['entries']
            assert q['leg1-mix0']['back']==p['clear']['return']
            stats=dict(goals=sum(s['score']),shots=sum(s['counts'].get('shoot',[0,0])),pass_strikes=sum(s['counts'].get('pass',[0,0])),
                       all_contacts=s['touches'],peaks=len(sequences),biggest_group=observed_bursts,high_z=s['maxZ'][0],highest_xy=s['maxV'][0],
                       wait=s['wait'][0],still=s['still'][0],restarts=sum(sum(v) for k,v in s['counts'].items() if k.startswith('restart-')),
                       live_seconds=s['live']/20,diagnosed_seconds=sum(s['control'])/20,
                       mean_outfield_km=mean(d/1000 for j,d in enumerate(s['dist']) if j%11),
                       combined_opp=audit["opp_action"],opp_first=audit["opp_touch"],first_then_ours=audit["opp_first_ours_later"],
                       quiet_in=p['clear']['entries'],quiet_back=p['clear']['return'],two_in=q['leg2-mix0']['raw'],two_back=q['leg2-mix0']['back'])
            assert stats['pass_strikes']==audit['n']
            games[seed]=dict(stats=stats,score=s['score'],sides=s['counts'],movement=p,return_sensitivity=q,
                             summary=audit,compare=compare,peaks=sorted(sequences,key=lambda r:-r['peak'])[:6],eventHash=sha(ev))
    stats={k:[v['stats'][k] for v in games.values()] for k in stats}
    counts={k:sum(vals) for k,vals in stats.items()}
    counts|={k:max(stats[k]) for k in ('biggest_group','high_z','highest_xy','wait','still')}
    counts['mean_outfield_km']/=len(games)
    return dict(arm=variant,games=games,total=counts)
if __name__=='__main__':
    archived=retention.Tape().ref
    source=read(E/'full-reference.json')
    ref=table('reference')
    assert ref['total']['pass_strikes']==6466 and ref['total']['quiet_back']==5809 and ref['total']['quiet_in']==39167
    print('reference',ref['total'])
    bounds={k:max(v['stats'][k] for v in ref['games'].values())+delta for k,delta in [('biggest_group',0),('high_z',0),('highest_xy',0),('wait',1),('still',1),('goals',0)]}
    for arg in sys.argv[1:]:
        arm=ref if arg=='reference' else table(arg)
        flags={seed:{k:r['stats'][k] for k,b in bounds.items() if r['stats'][k]>b or (k=='goals' and not r['stats']['shots'])} for seed,r in arm['games'].items()}
        d=E/'full'/arg/'screen.json'
        if not d.is_file():d.write_text(json.dumps(dict(arm,bounds=bounds,flags=flags),indent=2)+'\n')
        else:assert read(d)==json.loads(json.dumps(dict(arm,bounds=bounds,flags=flags)))
        print(arg,arm['total'],'flags', {k:v for k,v in flags.items() if v})
