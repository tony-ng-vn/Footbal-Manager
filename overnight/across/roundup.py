from inspect import raw,read
from collections import Counter
m=read('metrics')
groups=read('freeze')['groups']
for g in groups:
 a=m[g]['arms']
 print(g,[(k,x['sides']['short']) for k,x in a.items() if x['sides']['short']])
 for arm in ['reserve','clock']:
  t=a[arm];z=t['warnings']['rawSecond'];print(arm,'raw2',z['n'],'early',z['early'],'after',z['afterRepeat'],'anyEarly',z['anyEarly'],'body',z['body'],'support',z['eitherPlant'],'residual',z['residual'],'late',t['sides']['rawAfter100'])
for slow in [False,True]:
 r=[v for v in read('matched-plants') if (v['name']=='slowFollow')==slow and v['active']['fullMm'] is not None]
 for kind in ['active','passive']:
  total=sum(v[kind]['fullMm'] for v in r)
  print(slow,kind,len(r),'pre,hit,post shares',*[round(100*sum(v[kind][k] for v in r)/total,3) for k in ['preMm','hitMm','postMm']])
for name in ['slow3.2','slow4.2','slow2.2']:
 rs=raw(name)
 print(name,'time 0 cutoff, short, raw late',[(k,sum(q['check']['cutoff'] is not None and q['check']['cutoff']['time']==0 for q in [r['results'][k] for r in rs]),sum(r['results'][k]['warnings']['short'] for r in rs)) for k in ['reserve','stride','clock']])
 for r in rs:
  q=r['results']['reserve']
  if q['cause']=='short record':print('  ',r['key'],r['side'],q['hits'][0]['time'],q['horizon'],q['warnings'])
