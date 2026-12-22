from pathlib import Path
import sys,json,gzip
p=Path(__file__).parent
for name in sys.argv[1:]:
 f=p/(name+'-live-raw.json.gz')
 raw=json.load(gzip.open(f))
 summary=json.load(open(p/(name+'-live.json')))
 for r,s in zip(raw,summary):
  h=[h for g in r['groups'] for h in g['loads']]
  print(r['seed'],r['name'],'initial steps',s['stored'][0][1][:8], 'calls',len(s['sameTape']),'mis',s['passiveMismatch'],'max gap um',[(g['step'],g['id'],round(g['gap']*1e6,3),g['prior'],g['kind']) for g in h if g['gap']>1e-6][:5])
  if r['name']=='catch':
   print('tail',[(l['step'],l['id'],l['kind'],round(l['size'],4))for l in h if l['step']>=1260][:9])
   print('event',r['events'][0])
   print('change',[(q['k'],[c[:2]for c in q['old']],[c[:2]for c in q['current']])for q in s['changeKinds']])
