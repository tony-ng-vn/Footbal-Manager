from pathlib import Path
import json,sys
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import LANES,outcome
from candidates import margin
from support import Signal
for spec in sys.argv[1:]:
    group,idx,*names=spec.split(':')
    data=json.loads((out/(group+'.json')).read_text())
    row=data['rows'][int(idx)]
    s=row['sensor']
    case=row['case']; a=case['onset']
    print(group,idx,case,'sensor',s['plans'].get('transfer'))
    for x in s['senses']:
        signal=Signal(**{k:x[k] for k in Signal.__annotations__})
        print(' ',x['k']*2,'N',round(x['now_bw']*735.75,1),round(x['mean_bw']*735.75,1),'tilt',round(x['worst_deg'],1),'margins',*[round(y*1000,2) for y in [signal.margin,margin(signal),margin(signal,.25)]])
    for name in ['never',*names]:
        for label in LANES:
            if name=='never' and label=='contrary':continue
            g=outcome(row,name,label)
            cmd=g['command']
            if name!='never' and not cmd:
                print(name,label,'same as passive')
                continue
            print(name,label,'episodes',[(e['start']*2,e['stop']*2,e['parts'][0][0]) for e in g['episodes'][:3]], 'cmd', (cmd['start']*2,cmd['first_motor']*2) if cmd else None, 'settle',g['settled_ms'],'recovery',g['recovery_ms'],'fall',g['fall_ms'],'cross',g['crossed_ms'])
            sc=g['score']
            print(' ',sc['status'],'sole mm', [round(x,2) for x in g['early_soles_mm']],[round(x,2) for x in g['soles_mm']],'ball500',[round(x,2) for x in g['ball_500_mps']])
            print(' ','air',[(e['boot'][0],(e['lift']-a)*2,(e['loaded']-a)*2 if e['loaded'] else None,[round(z*1000,1) for z in e['offset_m']],[round(z,1) for z in e['slip_at_mm']]) for e in g['landings'][:4]])
            if 'heading_deg' in sc:print(' ',sc['failed'],sc['heading_deg'],sc['exit_mps'],sc['extra_along_Ns'],sc['plant_N'],sc['free_ms'],sc['peak_gap_mm'],sc['active_ms'],sc['delta_positive_J'],sc['boot_along_mps'])
