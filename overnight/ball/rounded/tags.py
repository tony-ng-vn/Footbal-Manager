from pathlib import Path
import json,sys,gzip
p=Path(__file__).parent
for name in sys.argv[1:]:
 for r in json.loads((p/(name+'-history.json')).read_text()):
  if r['name'] not in ('catch','sweep'):continue
  for e in r['tags']:
   print(r['name'],r['seed'],e['k'],e['id'],'closure',round(e['actual'],7),'dt us',round(e['dt']*1e6,6)if e['dt']!=None else '-', 'gap um',round(e['gap']*1e6,7),'manual dv/w',e['error'],e['spinError'])
 if name=='follow':
  for a in json.load(gzip.open(p/'anchor-check-live-raw.json.gz')):
   if a['seed']==2201 and a['name'] in ('stock','catch'):
    print(a['name'],'2201 tail',[(round(e['time'],5),e['kind'],e.get('player'))for e in a['events'] if e['time']>10.5])
