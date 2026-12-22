import json,sys
p=json.load(open(sys.argv[1]))
print({k:v for k,v in p.items() if k!='rows'})
for r in p['rows']:
 a=r['candidate']
 def n(key): return round(a[key],3) if key in a and a[key]!=None else '-'
 print(r['name'], r['input']['side'][0], 'base', int(r['stride']['ok']),a.get('side','-'),n('phaseMs'),n('gapMm'),n('plantMs'),n('nearMm'), n('maxSpeed'),n('maxDv'), n('dvStep'),n('toeRmsMm'), n('reachExcessMm'), ('ok' if a['ok'] else ','.join(a['reasons'])))
print(p['rows'][0])
