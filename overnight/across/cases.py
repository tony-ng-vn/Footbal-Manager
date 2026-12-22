from inspect import raw
for group,keys in [('round10-axis',['reference','cross','inside','atMark','angle90speed6','angle0speed3.2','angle0speed9']),('validation',['9883414']),('cross',['9883509','9883517','9883521']),('unseen',['9883725','9883731']),('slow2.2',['9883101']),('phase2.7',['phase22']),('slowFollow',['9883618','9883615','9883630']),('nearby',['distance0.01']),('follow',['9883618','9883602'])]:
 for r in raw(group):
  if r['key'] not in keys or r['side']=='Left' and r['key']!='phase22':continue
  i=r['input']
  print(group,r['key'],r['side'], 'X, Y, heading, speed, pace, phase input, delay ticks',*(round(i[k],6) for k in ['distance','lane','direction','speed','pace','phase','delay']))
  for arm in ['stride','clock','reserve','guard','original']:
   if arm not in r['results']:continue
   x=r['results'][arm];c=x['check'];f=x['follow'] or {};s=x['support']['rig'] or {};h=x['hits'];d=c['cutoff'] or {};rig=c['secondRig'] or {}
   rnd=lambda q:round(q,5) if q!=None else '-'
   print(arm,'go',rnd(x['exit']['time']) if x['launched'] else '-', 'events',[(rnd(a['time']),a['side'][:1]+a['part'][:1],rnd(a['outgoing']['velocity']['x']),rnd(a['outgoing']['velocity']['y'])) for a in h[:3]],
   'phase',rnd(x.get('firstPhase')),rnd(x.get('secondPhase')),'forward',int(x['forward']),'long',int(x['sustained']),x['cause'],rnd(d.get('time')),'skin',rnd(c['skinMm']),'min',rnd(c['nearest']['gapMm']),'later',rnd((c['later'] or {}).get('gapMm')),'travel',rnd(x['recovery']['travel']) if f else '-','root range',rnd(f.get('range')), 'plant',rnd(s.get('contactMm')),rnd(s.get('spanMm')),s.get('locked'),'second',rnd(rig.get('contactMm')),rnd(rig.get('spanMm')),rig.get('locked'))
