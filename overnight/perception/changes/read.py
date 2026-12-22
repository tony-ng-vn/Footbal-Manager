import json, sys
from pathlib import Path
root = Path(__file__).parent
def r(x): return None if x is None else round(x,4)
def what(y):
    return (y['player'], y['action'],r(y['time'])) if y else None
def out(q):
    return (what(q['first']),what(q['next']),r(q['motion']['alongM']) if q['motion'] else None)
for p in sys.argv[1:]:
    x=json.loads((root/(p+'.json')).read_text())
    for group,data in x.items():
        if not data:continue
        for label,rs in data['results'].items():
            print(group,label,rs['eligible'],rs['matchedForecasts'],rs['atTick'],rs['onApproach'])
            if label=='firstMatched':continue
            for row in data['rows']:
                q=row[label]
                if 'changed' not in q: print(row['seed'],row['k'],row['id'],q);continue
                print(row['seed'],row['k'],row['id'],(row['lateStock'] if label=='late' else row['response'][0])['action'],'->',q['track'][0]['action'],
                     'err',[r(t) for t in row['error']], 'request', r(q['targetM']),r(q['facingRad']), 'dxy',r(q['alongM']),r(q['acrossM']),
                     'motor',q['motor'],'stock',out(row['stock']), 'arm',out(q['changed']))
