import json,sys
for p in json.load(open(sys.argv[1])):
 print(p['group'])
 for key in ['all','active','driven','sustained','misses']:
  t=p[key]
  if not t['count']:continue
  print(key,*[str(k)+str(t[k]) for k in ('count','changed','rejected','adjacentChanged','sustained','missed','interior','worseDv','worseSpeed','worseReach','worseRms')],round(t['offsetMm'][2],2))
  if key=='driven':
   for part in ('ankle','toe'):
    print(part,*['%.2f->%.2f %d/%d >130 %d/%d'%(a['before'][1],a['after'][1],a['better'],a['worse'],a['over130'],a['stillOver130']) for a in t[part]])
 for r in p['rows']:
  if r['reject']:print('REJECT',r['name'],r['input']['side'],r['ok'],r['hits'],r['reject']['kind'],r['reject']['k'])
  elif r['name']=='reference':print('REF',r['input']['side'],r['a'],r['b'],r['offsetMm'],[round(x['brake'],3) for x in r['toe']['after']],r['after'])
