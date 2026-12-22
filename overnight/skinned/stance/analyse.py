from pathlib import Path
import os,json,math
s=Path(os.environ['S'])
get=lambda n:json.loads((s/(n+'.json')).read_bytes())
d=get('pressure')
paths=list(d['paths'].values())
c=[c for p in paths for c in p['changes']]
events=[h for q in d['clips'].values() for h in q['hits']]
print('pressure',len(paths),len(c),'clipped',[(a['start'],a['end']) for a in c if a['clipped']],len(events),d['verificationCount'],d['maxControlErrorMm'])
print('effective kick planes',[(p['example'],p['id'],p['last']) for p in paths if p['active']])
print('fractional checks',sum(p['checked']['poses'] for p in paths),'matrix checks',sum(p['checked']['matrices'] for p in paths))
for key in ['before','after']:
 print(key,'changed plants')
 for f in ['bound','toe','heel','base','low','reach']:
  a=[r[key][f] for r in c]
  print(f, '%.5f %.5f'%(min(a),max(a)))
 print('full coverage',sum(q[key]['coverage'] for q in c),sum(q[key]['samples'] for q in c))
 print('all coverage',sum(z['covered'] for p in paths for z in p[key]['spans']),sum(z['samples'] for p in paths for z in p[key]['spans']))
 print('changed legs')
 legs=[p[key]['legs']['Right' if p['side']=='Left' else 'Left'] for p in paths if p['active']]
 for label in ['lengthErrorMm','extension','jointSpeed','UpLeg','Leg','Foot','ToeBase','poleTurnDeg']:
  print(label,max(l['stats'][label]['value'] for l in legs))
 print('penetrations',sum(len(l['penetrated']) for l in legs),'flips',sum(len(l['flips']) for l in legs),'reaches outside plant',sum(len(l['unreachable']) for l in legs))
 print('all switches max mm',max(q['jumpMm'] for p in paths for v in p[key]['boundaries'].values() for q in v))
 print('min forward',min(v['minForward'] for p in paths for v in p[key]['heading'].values()))
 print('event overlaps',sum(h[key]['surface'][h['side']]['gapMm']<=0 for h in events),'event max positive gap',max(h[key]['surface'][h['side']]['gapMm'] for h in events))
print('worse toe,heel',sum(x['after']['toe']>x['before']['toe'] for x in c),sum(x['after']['heel']>x['before']['heel'] for x in c))
print('max mix error',max(p['residual'] for p in paths))
print('changed events',[(h['time'],h['before']['surface'][h['side']]['gapMm'],h['after']['surface'][h['side']]['gapMm']) for h in events if h['before']['surface'][h['side']]['gapMm']!=h['after']['surface'][h['side']]['gapMm']])
for s,z in get('stride')['records'].items():
 for key,h in z['variants'].items():
  c=h['legs'][z['support']]['summary']
  print(s,key,'event support',h['e']['support'],'low',c['low'],'max segment length error',c['stats']['lengthErrorMm'],'clamp',c['unreachable'],'max extension',c['stats']['extension'])
