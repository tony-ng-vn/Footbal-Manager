"""Small human review of the frozen structured report."""
from pathlib import Path
import json
C=Path(__file__).resolve().parent
data=json.loads((C/'report/totals.json').read_text())
def pair(r):
    return '/'.join(str(r[k]) for k in ['n','chosen','control','gains','losses','both','neither'])
print('N, private, alternative, gains, losses, both, neither')
for name in ['ordinary','wide','primary']:
    t=data[name]
    print(name)
    for arm,d in t['paired'].items():
        print(arm,' '.join(pair(d[k]) for k in ['pressure','compatible','clear','legacyUseful','legacySolo']))
    x=t['paired']['retry']
    for k in ['legacyFirst','legacyLong','activeThreat','deliberate','contestedLoss','physicalThreat',
              'projection','observed','first','useful','strictSolo','intent','clean','common_complete',
              'complete_threat','complete_bothReach','complete_activeThreat','common_intent']:
        print(k,pair(x[k]))
    if name=='primary':
        for label in ['fixed','retry']:print(label,x['pressure'] if label=='retry' else t['paired'][label]['pressure'])
        for label in ['chosen','fixed','retry','once5','retry5','jitter']:
            s=t['sides'][label]
            print(label,s['statuses'],'same',s['motionMatches'],'probes',s['gate'],s['blocked'],'miss',s['markerMiss'],s['miss'],
                  'clean',s['markerClean'],s['clean'],'before',s['achieved'],'split mirrors',s['mirrored'])
        for label in ['chosen','retry']:print(label,json.dumps(t['sides'][label]))
for name,c in data['responsePairs'].items():
    x=c['paired']['retry']
    print(name,' '.join(pair(x[k]) for k in ['pressure','legacyFirst','legacyUseful','legacySolo','clear','launch']))
    if name!='original':
        h=c['change']
        print('deltas',*(h.get(k) for k in ['chosenMovedBoth','chosenCensored','fixedMovedBoth','retryMovedBoth',
                'differentEvidence','differentDecision','pressureNewWinMoved','pressureNewLossMoved','A'+'DifferentPlant','B'+'DifferentPlant']))
        print('sight',c['sides']['chosen']['initialSight'],'timing',c['sides']['chosen']['ticks'])
print(data['decision'])
