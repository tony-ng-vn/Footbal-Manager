from pathlib import Path
import sys,json
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from assess import load_slices,Signal
from candidates import margin
from paired import outcome
def brief(p):
    return ('S' if p['score']['supported'] else 'D' if p['score']['directed'] else
            'P' if p['score']['powered'] else 'x',round(p['slip_mm']),p['fall_ms'])
_,_,rows=load_slices([out/'dev-a.json',out/'dev-b.json'])
print('seed lat | latest avg tilt xcom_margin finite_margin speed ankle | first later | primary then contrary')
for r in rows:
    print(r['case']['seed'], r['case']['lateral'],end=' ')
    for x in r['sensor']['senses']:
        s=Signal(**{k:x[k] for k in Signal.__annotations__})
        print([round(v,2) for v in (s.now_bw,s.mean_bw,s.worst_deg,1000*s.margin,1000*margin(s),s.speed_mps,s.ankle_mm)],end=' ')
    print(*[brief(outcome(r,n,l)) for n in ['always','delay'] for l in ('primary','contrary')])
