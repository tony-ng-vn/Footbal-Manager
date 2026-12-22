from pathlib import Path
import json,sys
o=Path(__file__).parent
for tag in sys.argv[1:]:
 for x in json.loads((o/f'screen-{tag}.json').read_text()):
  bad=[q['n'] for q in x['trials'] if not q.get('sequence') or not q.get('frames')]
  if bad: print(x['name'],bad,'n',x['original']['groups'],'times',[(h[0],h[2]) for h in x['original']['events']][-3:])
 for row in json.loads((o/f'detail-{tag}.json').read_text()):
  if row['name']!='post-9873724' or row['n'] not in (1,2):continue
  p=row['obs']
  print('post',row['n'],'cuts')
  def line(b):
   return [round((15.84-b['position']['x'])*1e9,8),*list(b['velocity'].values()),*list(b['spin'].values()),b['position']['z']]
  for e in p['events'][-3:]:
   print('hit@',e['t']*1000,line(e['before']),'->',line(e['actual']))
  for e in p['loads'][-2:]:
   print('load start',e['t']*1000,'duration',e['h']*1000,line(e['before']),'free',line(e['free']),'after',line(e['after']))
  print('end',line(p['a']['b']))
  print('last segments',[(s['kind'],s['t']*1000,s['dt']*1000) for s in p['segs'][-6:]])
