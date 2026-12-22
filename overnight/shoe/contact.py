"""Compare common first marker approaches only. No other impulse law is used."""
from pathlib import Path
from look import read
import csv,json,hashlib
S=Path(__file__).parent
ref=S.parent/'contact/results/shoe.csv'
seal=json.loads((S/'freeze.json').read_text())
assert hashlib.sha256(ref.read_bytes()).hexdigest()==seal['evidence']['../contact/results/shoe.csv']
cohort={r['name']:r for r in read('final/material')}
names={}
for side in ['Left','Right']:
 for label,arm,trial in [('reference','fixed','reference'),('near','fixed','near'),('otherLane','chosen','otherLane')]:
  names[f'{label}/{arm}/{side}']=f'original-{side}-{trial}'
 for key in ['9867851','9867857','9867859']:
  names[f'{key}/chosen/{side}']=f'{key}-{side}-chosen'
for name in cohort:
 if name.startswith('9868816-'):names[name]=name
rows=[]
for line in csv.DictReader(ref.open()):
 if line['number']!='1' or line['case'] not in names:continue
 case=names[line['case']]
 r=cohort[case]
 h=r['old'];m=r['measured'];a=r['first'];b=r['trial']
 assert h['name']+'/'+h['part']==line['marker']
 rows.append(dict(case=case,source=line['case'],marker=line['marker'],
  otherLawSphereS=line['time_s'],unchangedSphereS=h['time'],deltaUs=(h['time']-float(line['time_s']))*1e6,
  otherLawSkinMm=line['skin_gap_mm'],unchangedSkinMm=m['gapMm'],
  otherLawClosingMps=line['approach'],unchangedClosingMps=h['closing'],
  surfaceName=a.get('name'),surfaceS=a.get('time'),surfaceClosingMps=a.get('closing'),
  candidateS=b.get('time'),beforeGroundExitZ=a.get('exit',[None]*3)[2],
  originalEvents=len(r['oldEvents']),originalFirstOnly=True))
with (S/'contact-first.csv').open('x') as f:
 out=csv.DictWriter(f,fieldnames=rows[0].keys(),lineterminator='\n')
 out.writeheader()
 out.writerows(rows)
print('Common first events',len(rows),'max time delta us',max(abs(r['deltaUs']) for r in rows))
print('Missing or no-sphere rows',set(names)-set(r['source'] for r in rows))
for k in names.values():
 if k.startswith('9867851'):print(k,cohort[k]['first']['kind'],cohort[k].get('oldEvents'))
