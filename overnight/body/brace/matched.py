from pathlib import Path
import json,math,sys
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import LANES,outcome
from log import append,read,details
from diagnostic import verify
final=read('final.json')['rows']
names=read('final.json')['names']
for name in ['mirror','reverse']:
    panel=read(name+'.json')
    deltas=[]
    where=[]
    for row in panel['rows']:
        verify(row)
        a=next(r for r in final if row['case']['seed']==r['case']['seed'])
        variables={'sign','target'} if name=='mirror' else {'lateral','back','counter'}
        assert all(row['case'][k]==v for k,v in a['case'].items() if k not in variables)
        if name=='reverse':
            assert all(row['case'][k]==-a['case'][k] for k in variables)
        for arm in names:
            for lane in LANES:
                x,y=outcome(a,arm,lane),outcome(row,arm,lane)
                if name=='mirror':
                    assert y['score']['lane_deg']==-x['score']['lane_deg']
                    assert row['case']['target']!=a['case']['target']
                    assert row['case']['sign']==-a['case']['sign']
                    delta=math.dist(x['soles_mm'],y['soles_mm'][::-1])
                    deltas.append(delta)
                    if (x['fall_ms'],x['recovery_ms'],x['score']['status'],x['score']['supported'],x['settled_ms'])!=(y['fall_ms'],y['recovery_ms'],y['score']['status'],y['score']['supported'],y['settled_ms']) or delta>.001:
                        where.append([row['case']['seed'],arm,lane,delta])
    summary=dict(group=name,arm_lane_pairs=len(panel['rows'])*len(names)*2,mismatches=where,max_mirror_mm=max(deltas, default=None))
    print(summary)
    (out/(name+'-check.json')).write_text(json.dumps(summary,indent=2)+'\n')
    if name=='reverse':
        feedback='The immediate two-way ordinary example lost both under reversal. A separate 21.331 N s reversal switched the permission check to a delayed strike and added a fall in both lanes. The earlier contact rule declined that one.'
    else:
        feedback='Mirrored arm and lane assignments were compared with their registered original openings. See mirror-check.json for all mismatches.'
    append(dict(round=name,hypothesis='What changes under this predeclared matched transformation?',change=name+' only on four preassigned final openings.',command='paired.py '+name+' OUTPUT always delay strict contact transfer and matched.py',inputs=name+' group of initial.json',measured=dict(check=summary,transfer=details(read(name+'-stats.json')['stats']['transfer'])),feedback=feedback,decision='Retain these controls outside the independent denominator.',next='Examine the missing settled-control opportunity on a separately registered diagnostic panel.'))
