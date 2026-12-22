from pathlib import Path
import json,sys
d=Path(__file__).parent
q=json.loads((d/'witness.json').read_text())
for item in q:
 print('---', item['start'])
 for label in ('stock','defer','omit'):
  c=item['rows'][label]
  print(label, c['motor'], c['first'],c['targetM'],c['facingRad'],c['edits'])
  for t in c['trace']:
   print(t['tick'],t['action'],*[round(v,4) if v is not None else 'X' for v in [t['ageS'],t['speed'],t['estimateError'],*t['target'],*t['player'],t['achievedFacing'],t['wantedFacing'],t['swing'],t['bootSwing']]])
y=json.loads((d/'causal.json').read_text())
for a in y['runs'][::2]:
 print(a['mode'],a['straightEdits'],a['changedEdits'])
 for t,r in a['details'].items():
  print(t,r['afterImpactMs'],r['residualM'],r['targetDifferenceM'],r['body'],r['lateralM'])
 print(a['oneVsNone'])
