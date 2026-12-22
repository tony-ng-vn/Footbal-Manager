from inspect import read,raw
from collections import Counter
import sys
def compare(groups):
 ss=[read(name) for name in groups]
 rows=[r for g in groups for r in raw(g)]
 for arm in ss[0]['totals']:
  armrows=[r['results'][arm] for r in rows]
  print(arm,' '.join(f"{key} {sum(s['pairs'][arm][key] for s in ss)}" for key in ['first','forward','driven','sustained','next']),
  ' '.join(f"{key} {sum(s['totals'][arm][key] for s in ss)}" for key in ['raw','launched','failedLaunch','invalid','later']))
  if arm in ('stride','fixed','clock','original','ready'):continue
  for b in ['clock','original','stride','ready','meet']:
   if b==arm:continue
   print(' vs',b,' '.join("%s +%s/-%s"%(f,*[sum(len(s['deltas'][arm+'-'+b][f][j]) for s in ss) for j in ['gains','losses']]) for f in ['first','forward','sustained','next']))
  print('exits',Counter(x['exit']['reason'] for x in armrows),'cause',Counter(x['cause'] for x in armrows))
  print('late/short',Counter('too early' if r['hits'][1]['time']-r['hits'][0]['time']<=.1 else r['cause'] for r in armrows if len(r['hits'])>1))
  print('timing',Counter((x['exit']['tick'],x['forward']) for x in armrows if x['launched']))
  print('took and failed',Counter(x['cause'] for x in armrows if x['launched'] and not x['forward']))
 for r in rows[::2]:
  v=r['results'];m=v[list(v)[-1]]
  others=v['clock']
  if not (m['launched'] or others['forward'] or m['forward'] or len(m['hits'])>1):continue
  x=r['input']
  def one(a):
   tick=str(a['exit']['tick']) if a['launched'] else 'n'
   return tick+('+' if a['forward'] else '*' if a['first'] else 'x' if a['check']['cutoff'] else '-')
  t=m['hits'][0]['time'] if m['hits'] else None
  f=m['exit'].get('forecast') or {}
  print(r['key'],round(x['speed'],1),x.get('steps'),round(x['phase'],2),round(x.get('offset',0),2),
    ' '.join(one(y) for y in v.values()),'forecast',round(1000*f.get('gap',0)),'bare',round(m['check']['nearest']['gapMm']),m['cause'],round(1000*(m['hits'][1]['time']-t)) if len(m['hits'])>1 else '')
if __name__=='__main__':compare(sys.argv[1:])
