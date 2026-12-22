from pathlib import Path
import json
d=Path(__file__).parent
def read(s):return json.loads((d/(s+'.json')).read_text())
def n(e):
 if e is None:return '-'
 return '%s %s %s @%.6f'%(e['player'],e['kind'],e.get('action',''),e['time'])
def what(c):
 return [n(c['first']),n(c['next']),c['stop'] and c['stop']['kind'],c['control'] and c['control']['player']]
def f(r):
 q=r['first']
 print(r['seed'],r.get('flip'),r['k'],r['id'],r['kick'],r.get('release',r.get('launch')),r.get('error'))
 print('stock',what(r['stock']),r['response'][0]['action'],r['response'][0]['player'])
 for a in ('first','late','endpoint','defer'):
  if a not in r:continue
  w=r[a]
  if not w.get('changed'): print(a,w);continue
  print(a,what(w['changed']),w['track'][0]['action'],'age, delay, shift, displacement',w['ageS'],w['firstMs'],w['targetM'],w['alongM'],w['acrossM'],w['motor'])
for group in ('base','altered'):
 rows = sum([read('paired-'+group+'-'+str(i))['rows'] for i in (0,4,8)],[])
 for r in rows:
  if r['stock']['namedFirst']!=r['first']['changed']['namedFirst']:f(r)
 for key in ('first','late','endpoint'):
  x=[r for r in rows if r[key].get('changed')]
  print(group,key,'late missing',[(r['seed'],r['k'],r['id'],r[key].get('reason')) for r in rows if not r[key].get('changed')], 'team losses',[(r['seed'],r['k'],r['id'],what(r['stock']),what(r[key]['changed'])) for r in x if r['stock']['teamNext'] and not r[key]['changed']['teamNext']])
  print('seed gains/losses',[(r['seed'],r['k'],r['id'],r[key]['changed']['teamNext']) for r in x if r['stock']['teamNext']!=r[key]['changed']['teamNext']])
for size in ['fresh','freshShort']:
 for arm in ['still','closing']:
  rows=read(size+'-'+arm)[arm]['rows']
  for label in ['defer','first']:
   print(size,arm,label,'lost first',[(r['seed'],what(r['stock']),what(r[label]['changed'])) for r in rows if r['stock']['namedFirst'] and not r[label]['changed']['namedFirst']])
print('witness',read('bounded')[0]['kick'])
