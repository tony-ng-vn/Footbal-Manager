"""Print only frozen report endpoints, with weights and units made explicit."""
import json,sys
from pathlib import Path
data=json.load(open(sys.argv[1]))
def interval(r):
    f=lambda x: f"{x:+.2f}" if x is not None else 'NA'
    return f(r['delta']) + (' [' + ', '.join(map(f,r['ci']))+']' if r['ci'] else '')
arms=('reference','turf','forecast','both')
comparisons=('forecast-reference','both-turf')
print('Independent seeds',data['starts'],'recorded minutes',data['minutes'])
for opp,p in data['panels'].items():
    print(opp)
    for team in ('0','1','all'):
        s=p[team]['primary']
        print(team,'n, opp foot/act/signal, loss, unresolved, complete, metres, pos, open, 20m, shot')
        for a in arms:
            print(a,' '.join(str(round(s['counts'][a][k],2)) for k in
                ('passes','oppFoot','oppAct','oppSignal','loss','unresolved','complete','metres','forward','openMetres','visits','shots')))
        for c in comparisons:
            x=s['contrasts'][c]
            print(c,'loss',interval(x['loss']),'completion',interval(x['complete']),'net',interval(x['metres']),'bounds',[round(v,2) for v in x['lossBounds']])
