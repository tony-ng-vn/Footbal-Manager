from pathlib import Path
import sys,json,statistics,collections
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import outcome,LANES
def code(y,r):
    s=y["score"]
    return (('-' if not y["command"] else 'S' if s['supported'] else 'D' if s['directed'] else 'P' if s['powered'] else 'm' if s['status']=='swing missed' else 'x') +
            ('f' if y['fall_ms'] is not None else 'd' if y['dragged'] else '.' if y['stable_plant'] else 'u') +
            ('t' if y['settled_ms'] is not None else ' '))
for target in sys.argv[1:]:
    data=json.loads((out/(target+'.json')).read_text())
    print(target, 'seed lateral grip boot | now avg tilt margin xy speed ankle |',*data['names'])
    for r in data['rows']:
        c=r['case']
        x=next(iter(r['sensor']['senses']),None)
        cols=[c['seed'],c['lateral'],c['grip'],c['target'][0]]
        if x:
            cols+=['%.2f'%x['now_bw'],'%.2f'%x['mean_bw'],'%.1f'%x['worst_deg'],'%.1f'%x['margin_mm'],[round(1000*z) for z in x['local_m']], '%.2f'%x['speed_mps'],'%.1f'%x['ankle_mm']]
        print(*cols,'|',*[''.join(code(outcome(r,n,l),r) for l in LANES) for n in data['names']])
    for n in data['names']:
        print(n,end=' ')
        for l in LANES:
            group=[outcome(r,n,l) for r in data['rows']]
            base=[outcome(r,'never',l) for r in data['rows']]
            print([sum(g['command'] is not None for g in group),sum(g['score']['powered'] for g in group),sum(g['score']['supported'] for g in group),sum(g['fall_ms'] is not None and b['fall_ms'] is None for g,b in zip(group,base)),sum(g['stable_plant'] for g in group),sum(g['settled_ms'] is not None for g in group),round(statistics.median(g['slip_mm'] for g in group),1)],end=' ')
        print()
