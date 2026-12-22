from inspect import raw,read
import sys
from collections import Counter
def label(q):
 a=q['hits']
 return ('go%d'%q['exit']['tick'] if q['launched'] else 'skip')+('/'+str(round(q['check']['nearest']['gapMm'],1))+'mm' if not a else '/'+('/'.join('%.3f%s%s'%(h['time'],h['side'][0],h['part'][0]) for h in a[:2])))+('+' if q['forward'] else '-')+q['cause']
for name in sys.argv[1:]:
 s=read(name);rows=raw(name)
 print(name,'credited',[(arm,x['next']) for arm,x in s['totals'].items() if x['next']])
 for row in rows:
  a=row['results']; q=a['reserve']
  if q['next'] or any(x['next'] for x in a.values()):print('next',row['key'],row['side'],[arm for arm,x in a.items() if x['next']])
  if row['side']=='Left':continue
  if not any(a[arm]['forward'] for arm in ['reserve','clock','guard','stride','original']) and not q['hits'][1:]:continue
  reasons=Counter(h['reason'] for h in q['decisions'])
  print(row['key'],label(q),label(a['clock']),label(a['stride']),label(a['guard']),dict(reasons))
  if a['clock']['forward'] and not q['forward']:
   d=q['decisions'][a['clock']['exit']['tick']];print('  at clock',d['reason'],d.get('forecast'))
