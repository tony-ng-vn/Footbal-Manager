from inspect import read,raw
from collections import Counter
groups=read('freeze')['groups']
m=read('metrics')
for g in groups+['slow3.2','slow4.2','nearby']:
 r=m[g]
 print(g,'sides raw first forward next launches warnings (all and second) and exclusive')
 for arm in ['reserve','clock']:
  a=r['arms'][arm];s=a['sides'];x=a['warnings'];w=x['all'];z=x['rawSecond']
  print(arm,*[s[k] for k in ['raw','first','forward','driven','long','next','launched','rawSecond','rawAfter100','neverBy650','fewerTwo']],*(str(w[k])+'/'+str(z[k]) for k in ['anyEarly','residual','body','eitherPlant','short','missingRigWindow']),a['causes'])
  print('    ',{k:v for k,v in a['forwardOnly'].items() if k in ['skinOver5','earlyRelease']},'later reasons',z)
 for a in ['clock','guard','stride','original','ready']:
  if a not in r['reserveVersus']: continue
  c=r['reserveVersus'][a]['clean']
  print(a,c['n'],'F',c['forward']['a'],c['forward']['b'],len(c['forward']['gains']),len(c['forward']['losses']),'long',c['sustained']['a'],c['sustained']['b'])
def stats(rows):
 def rng(xs):
  if not xs:return '-'
  a=sorted(xs);n=len(a);return '%.2f/%.2f/%.2f'%(a[0],(a[n//2]+a[(n-1)//2])/2,a[-1])
 print('n',len(rows),'full',rng([u['support']['fullMm'] for u in rows if u['support']['fullMm'] is not None]),'shoe',rng([u['support']['shoeMm'] for u in rows]), 'skin',rng([u['skin'] for u in rows]),'close',sum(u['close'] for u in rows),'long close',sum(u['close'] and u['long'] for u in rows),'frame high',sum(max(u['support']['floor'])>3 for u in rows),'void',sum(bool(u['support']['missing']) for u in rows))
pl=raw('plant-details')
for g in groups:
 for arm in ['reserve','clock']:
  d=[p for p in pl if p['name']==g and p['arm']==arm]
  print(g,arm,end=' ');stats(d)
for slow in [False,True]:
 for active in [False,True]:
  d={p['path']:p for p in pl if (p['name']=='slowFollow')==slow and p['active']==active}
  print('slow',slow,'active',active,end=' ');stats(list(d.values()))
