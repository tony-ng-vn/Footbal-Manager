from pathlib import Path
import json,sys
root=Path(__file__).parent
def r(a):return round(a,5) if a!=None else None
def compact(e):return [(e.get('player'),e.get('action'),e['kind'],r(e['time']))] if e else []
for path in sys.argv[1:]:
  q=json.loads((root/(path+'.json')).read_text())
  for name,x in q.items():
    print(path,name)
    for arm,res in x['results'].items():
      print(arm,res.get('threatened'),len(res.get('turnover',[])))
    for y in x['rows']:
      a=y['stock']
      for arm in x['results']:
        if 'changed' not in y.get(arm,{}): continue
        z=y[arm];b=z['changed']
        if a['namedFirst'] and b['rivalFirst'] or y['seed']==9878458 and arm=='defer':
          print(y['seed'],y['k'],arm,'impact',r(y['kick']['time']),'change',z['edits'],'actor',[(s['action'],r(s['ageS']),r(s['speed']),r(s['targetAlong'])) for s in y['response']+z['track']], 'stock',compact(a['first']),compact(a['next']), 'new', compact(b['first']),compact(b['next']),'motor',z['motor'],'along',r(z['alongM']),'across',r(z['acrossM']))
