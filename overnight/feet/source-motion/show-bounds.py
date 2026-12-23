import json,sys
from statistics import median
d=json.load(open(sys.argv[1]))
for g in d:
 rows=g['rows']
 r=[p for p in rows if p['reject']]
 print(g['group'],'rejections',len(r),'old impulses',sum(p['reject']['originalApplied'] for p in r),'new',sum(p['reject']['wouldApply'] for p in r))
 if not r:print('No rejections')
 for p in r:
  if p['hits'] and not p['ok']:continue
  j=p['reject']
  print(p['name'],p['input']['side'][0],j['kind'],j['k'],j['originalApplied'],j['wouldApply'],None if not j['proposedOut'] else [round(u,2) for u in j['proposedOut'].values()])
 for label,subset in [('all',rows),('driven',[p for p in rows if p['launched'] and p['ok']]),('sustained',[p for p in rows if p['launched'] and p['ok'] and p.get('sustained')])]:
  if not subset:continue
  print(label,len(subset),'fixed/interior/either over 130, median floor',*[part+':'+str([sum(p[part]['bound'][k]>130 for p in subset) for k in ('fixed','interior','floor')])+','+str(round(median(p[part]['bound']['floor'] for p in subset),2)) for part in ('toe','ankle')])
 for p in rows:
  if p['name']=='reference': print(p['input']['side'],p['toe']['bound'],p['ankle']['bound'])
