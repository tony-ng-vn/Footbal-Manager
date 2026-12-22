from inspect import raw,read
import sys
from collections import Counter
for name in sys.argv[1:]:
 data=raw(name);s=read(name)
 print(name)
 for arm in ['stride','clock','original','ready','reserve']:
  rows=[(r['key'],r['side'],r['results'][arm]) for r in data]
  print(arm,s['pairs'][arm],s['totals'][arm]['causes'],Counter(f for _,_,q in rows for f,state in q['warnings'].items() if state))
  v=s['deltas'].get(arm+'-clock')
  if v:print(' vs clock',[(f,len(v[f]['gains']),len(v[f]['losses']))for f in ['first','forward','next']])
  for key,side,q in rows:
   if len(q['hits'])<2:continue
   h,b=q['hits'][:2];gap=b['time']-h['time']
   if gap<=.1:continue
   print('late',key,side,len(q['hits']),round(gap*1000,1),round(h['time'],4),q['cause'],q['check']['cutoff'],[k for k,v in q['warnings'].items() if v])
