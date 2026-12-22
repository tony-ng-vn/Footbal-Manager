"""Evaluate the necessary predeclared numerical conditions, without simulation."""
import json
from pathlib import Path
d=Path(__file__).resolve().parent
def load(name):
    return json.loads((d/name).read_text())
def compact(data):
    obj={'starts':data['starts'],'minutes':data['minutes'],
         'releases':sum(g[s]['passes'] for g in data['byStart'] for s in ('home','away')),'conditions':{}}
    for o in ('low','equal'):
        home=data['panels'][o]['0']
        other=data['panels'][o]['1']
        for name in ('forecast-reference','both-turf'):
            c=home['primary']['contrasts'][name]
            away=other['primary']['contrasts'][name]
            tests=dict(minimum_starts=data['starts']>=12,
                       progressing=c['metres']['ci'][0]>0,
                       turnover_upper=c['loss']['ci'][1]<=5,
                       forward_preserved=c['forward']['delta']>=0,
                       open_preserved=c['openMetres']['delta']>=0,
                       home_point_safe=c['loss']['delta']<=5,
                       away_point_safe=away['loss']['delta']<=5)
            row=dict(tests=tests,necessary_conditions_met=all(tests.values()),
                home={k:c[k] for k in ('loss','complete','metres','openMetres','forward','lossBounds')},
                away={k:away[k] for k in ('loss','complete','metres')},
                beyond_harm_boundary=c['loss']['ci'][0]>5 or c['metres']['ci'][1]<0)
            obj['conditions'][o+'/'+name]=row
    assert all(not r['necessary_conditions_met'] for r in obj['conditions'].values())
    assert all(not r['beyond_harm_boundary'] for r in obj['conditions'].values())
    return obj
full=compact(load('confirmation-result.json'))
subset=compact(load('strict-result.json'))
assert (full['starts'],full['releases'],subset['starts'],subset['releases'])==(16,1578,12,1175)
out=dict(result='inconclusive',decision='hold forecast',independent_validation_and_history=10,
         confirmation=full,strict_subset_after_link_repair=subset,units={'rates':'percentage points','metres':'m/min'},
         inference='Approximate 95% two-sided paired seed jackknife intervals. Bounds on unresolved actions are separate.',
         scope='Whole interventions on both squads in the first minute. No attribution to a technique or proof of harm.')
(d/'decision.json').write_text(json.dumps(out,indent=2)+'\n',encoding='ascii')
for sample in (full,subset):
    for k,r in sample['conditions'].items():
        print(sample['starts'],k,'failed',', '.join(name for name,ok in r['tests'].items() if not ok))
