from pathlib import Path
import json,sys
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import outcome,LANES
def get(path):return json.loads((out/(path+'.json')).read_text())
for group in sys.argv[1:]:
    stats=get(group+'-stats')['stats']
    diag=get(group+'.diagnostic')
    rows=get(group)['rows']
    print(group,'N',len(rows))
    for name,j in stats.items():
        print(name,'both',j['both'],'ref',j['refused'],'no cue',j['unavailable'],'wait',j['deferred'])
        for lane in LANES:
            s=j[lane]
            print(lane[0],*[s[k] for k in ('commands','intended','release','settled','stable_settled','powered','directed','supported','supported_after_settle','stable','falls','early_mm','full_mm','late_drag','standing_drag','angles')],s['supported_keys'])
    for lane in LANES:
        s=stats['transfer'][lane]
        print(lane,s['comparisons']['never'],'vs always',s['comparisons']['always'],'denied',[(k,v) for k,v in s.items() if k.startswith('denied')])
        for n in ['always','delay','transfer']:
            print(n, {k:v for k,v in diag['landing'][n][lane].items() if k!='details'})
    print('pressure n cmd sup-P sup-C stable-P stable-C falls-P falls-C')
    for k,b in diag['subgroups'].items():
        x,y=b['transfer'].values()
        print(k,x['n'],x['commands'],x['supported'],y['supported'],x['stable'],y['stable'],x['falls'],y['falls'])
