import json, os, csv, math
from collections import Counter
from pathlib import Path
root=Path(os.environ['O'])
D=root/'results'
get=lambda f:json.loads(f.read_bytes())
rollup={}
for name in ('original','heldout'):
 data=get(D/(name+'.json'))
 passages=[p for group in data['cases'] for p in group['passes']]
 pairs=[p for group in data['cases'] for p in group['adjacent']]
 arrivals=[p for p in passages if p['selection']['label'] in ('open','middle','closing')]
 assert all(r['atStock']['gap']>0 and r['deltaMs'] is None and r['outcome']=='miss' for r in passages)
 assert len(passages)==len(list(csv.DictReader((D/(name+'.csv')).open())) )
 print(name)
 groups=[]
 for group in data['cases']:
  x=group['setup']
  s=group['summary']
  r=group['reaction']
  print(x['seed'],x['variant'],s['passes'],s['firstTeammate'],s['intended'],s['selection'].get('closing',0),s['segments'],r['launched'],r['outcomes'])
  groups.append(dict(setup=x,summary=s,arm=r))
 print('Earlier entries')
 for a in pairs:
  h=a.get('first')
  if h and h['reason']=='entry':
   print(a['seed'],a['variant'],a['passer'],a['stock'],h['player'],h['side'],h['part'],a['deltaMs'],h['closing'],h['integratedGap'])
 altered=[]
 for p in passages:
  a=p['reaction']
  if a['outcome']!='miss' or abs(p['gapChange'])>1e-9 or p['opportunities'] and p['opportunities'][0]['foot']!=None:
   print('arm',p['seed'],p['variant'],p['stock'],p['named'],p['selection']['label'],p['stockTime'],a['outcome'],a.get('deltaMs'),p['atStock']['gap'],a['atStock']['gap'],p['gapChange'])
   altered.append(p)
  if a['outcome']!='miss':
   print(json.dumps({'opportunities':p['opportunities'],'first':a.get('first')}))
  assert p['transportError']==0 and a['transportError']==0
 def nearest(rows):
  return min(rows,key=lambda p:p['atStock']['gap'])
 near=nearest(arrivals)
 print('closest teammate',near['seed'],near['variant'],near['stock'],near['stockTime'],near['atStock']['gap'])
 print('teammate outcomes',Counter(p['selection']['outcome'] for p in arrivals))
 print('counts of nearest parts',Counter((p['atStock']['side'],p['atStock']['part']) for p in arrivals))
 print('extra contacts',[(s['setup']['seed'],s['setup']['variant'],p['release'],p['stock'],p['conditionalReceiver'].get('time')) for s in data['cases'] for p in s['adjacent'] if p.get('conditionalReceiver') and p['outcome']=='other-first'])
 rollup[name]=dict(totals=data['totals'],groups=groups,closestReceipt=near,changedOrLaunched=altered)
proof=get(D/'proof.json')
print('unmatched controls',[(c['name'],c['ignoredLater'],c['first']['side'] if 'first' in c else None) for c in proof['controls']['checks']])
print('bounded motor/native',[(v['actor'],v['minimum']['locked'],v['atStock']['locked']) for v in proof['bounds']])
w=get(root/'witness.json')
for i in [4,5,7,8,9]:
 h=w['impacts'][i]
 print('detail',h['player'],h.get('request'),h['proxy']['swingAtEnd'],h['incident'],h['outgoing']['velocity'])
with (root/'summary.json').open('x') as f:
 print(json.dumps(rollup),file=f)
