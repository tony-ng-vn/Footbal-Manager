from pathlib import Path
import json
d=Path(__file__).parent
for key in ['before','after']:
 rows=[json.loads(line) for line in (d/f'reference-{key}.jsonl').read_text().splitlines()]
 assert len(rows)==24
 print(key,'speed in m/s, reference metres, absolute errors in metres at 120,240,480,960,1920Hz')
 for r in rows:
  steps=r['steps']
  errs=[abs(v['error']) for v in steps]
  print(r['surface'],'roll' if r['rolling'] else 'slide',r['speed'], '%.10g'%r['reference']['metres'], *('%.6g'%v for v in errs))
 for rolling in [True,False]:
  group=[r for r in rows if r['rolling']==rolling]
  print('roll' if rolling else 'slide')
  print('max absolute', [max(abs(r['steps'][i]['error']) for r in group) for i in range(5)])
  print('max relative', [max(abs(r['steps'][i]['error'])/r['reference']['metres'] for r in group) for i in range(5)])
  print('min and max stop lag in step units',min(p['stopLag']*p['hz'] for r in group for p in r['steps']),max(p['stopLag']*p['hz'] for r in group for p in r['steps']))
  print('strictly improved at 1920',sum(abs(r['steps'][0]['error'])>abs(r['steps'][-1]['error']) for r in group))
