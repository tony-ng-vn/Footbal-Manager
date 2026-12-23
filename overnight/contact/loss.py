import os,gzip,json,sys
for f in sys.argv[1:]:
 r=json.load(gzip.open(f))
 for x in r['rows']:
  for k,y in x['arms'].items():
   a,b=y['old'],y['now']
   for who in ['A','B']:
    if not a.get(who,{}).get('credit') or b.get(who,{}).get('credit'):continue
    print(x['key'],x['side'],k,who,a['seq'],b['seq'],b['stop'],b['invalid'])
    for z in [a,b]:
     hit=next((h for h in z['hits'] if h['who']==who),None)
     if hit:print(hit['time'],hit['exit'],hit['reason'],hit.get('material'))
   if a['clean'] and not b['clean']:print('lost valid',x['key'],x['side'],k,b['stop'])
