import sys,os
from inspect import raw
for name in sys.argv[1:]:
 s,key,arm,side=name.split('/')
 r=next(r for r in raw(s) if r['key']==key and r['side']==side)
 q=r['results'][arm];a=q['hits'];e=q['exit'];c=q['check']
 print(name,'input',r['input'])
 print('root',q['root0'],'phase0',q['phase0'],'final',e,'launch',q['launched'],'active',q['activeToe'],'forward',q['forward'],'cause',q['cause'])
 print('contact',len(a),'first',q['first'],'phase',q.get('firstPhase'),'next',q['next'], 'post',q['follow'])
 print('support',q['support'],'recovery',q['recovery'])
 print('audit',c)
 for h in a[:2]:print(h['time'],h['k'],h['fraction'],h['side'],h['part'],h['velocity'],h['outgoing']['velocity'],h['incident']['position'])
