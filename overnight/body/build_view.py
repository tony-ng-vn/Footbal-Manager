"""Pack two independently checked 20 Hz recordings into the offline viewer."""
import json
from pathlib import Path

here = Path(__file__).parent
def load(name):
    return json.loads((here/name).read_text())

arms = ('recovery','early_brace')
runs=[]
for filename in ('final-replay.json', 'validation-replay.json'):
    for r in load(filename)['replays']:
        c=r['case']
        panels=[]
        times=[]
        for arm in arms:
            src=r['panels'][arm]
            points=[]
            t=[]
            for f in src['frames']:
                ms=2*(f['sample']-c['onset'])
                if -180 <= ms <= 2150:
                    t.append(ms)
                    points.append([[round(1000*x) for x in point] for point in f['points_m']])
            if times:
                assert times==t
            times=t
            panels.append(dict(outcome=src['outcome'],frames=points))
        runs.append(dict(seed=c['seed'],push=c['lateral'],speed=c['speed'],foot=c['target'].split('_')[0],
                         times=times,group=r['group'].capitalize(),arms=panels))
summary=load('final.json')['summary']
def dump(x):
    return json.dumps(x,separators=(',',':'),allow_nan=False)
template=(here/'replay-template.html').read_text()
(here/'replay.html').write_text(template.replace('__TRACES__',dump(runs)).replace('__TOTALS__',dump([summary[a] for a in arms])))
