import json,sys
d=json.load(open(sys.argv[1]))
for r in d['ref']:
 print(r['side'],r['region'],r['afterFirstMs'],'lever',r['collapseMm'],r['collapseStep'])
 for p in r['peak']:
  print('step',p['centre'],'brake',*[round(p[k],3) for k in ['total','root','swing','gait','curvature','interaction','lock','weight','differenceMm']])
 print('joins',r['joins'],'control',r['sameKnot'])
for group in d['groups']:
 print(group['group'])
 for key in ['active','driven','missed']:
  g=group[key]
  if g['count']: print(key, g['count'],list(g['regions'].values()),g['over130'],'major',g['blendOverHalf'],g['lockOverHalf'],'median terms',*[round(g['stats'][k][1],2) for k in ['total','swing','gait','blend','lock']],'collapse',*[round(v,2) for v in g['collapseMm']])
