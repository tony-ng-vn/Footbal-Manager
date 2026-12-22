import json,sys,pathlib
d=pathlib.Path(sys.argv[1]); entries=[json.loads(p.read_text()) for p in sorted(d.glob('[0-9]*.json'))]
for k in (0,1):
 groups=[a['midpoints'][k] for a in entries]
 counts={key:sum(g['counts'][key] for g in groups) for key in groups[0]['counts']}
 print('seconds',k+1,counts)
for a in entries:
 branch=a.get('active') or {}; p=branch.get('stable'); l=branch.get('loss')
 print(a['seed'],'first stable',[(p[k] or {}).get('id') for k in ('stock','trial')] if p else None,'first loss',l and [l['id'],l['time'],l.get('firstChanged'),l['stock']['entry'],l['trial']['entry']])
 for r in a['probes']['recovery']:
  if 'response' in r:print('new cue',r['id'],r['response'])
