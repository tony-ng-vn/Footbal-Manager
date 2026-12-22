import json,sys
for p in json.load(open(sys.argv[1])):
 print(p['id'],p['publishedMatch'],p['frames'],p['slewHits'],p['maxHingeRate'],p['atJointLimit'],p['packTranslation'])
 tiny=lambda e:None if e is None else [e['side'],e['i']+30,[e['start']+30,e['end']+30],round(e['drive'],3),round(e['drift'],3),round(e['facing'],3),e['alternative']]
 print('cross',tiny(p['event']),'repeat centres',[(v['side'],v['i']+30) if v else None for v in (p['fitCandidate'],p['reducedCandidate'])])
 if not p.get('measurements'):continue
 print('cap',p['slewNear'],'stops',p['stopsNear'])
 for key in ['measurements','authored']:
  if key not in p: continue
  q=p[key]
  if q['clipped']: print('CLIPPED');continue
  print(key,'fit rms',round(q['sourceToFitRelativeMm'],2),round(q['fitToRigRelativeMm'],2))
  for level in ('src','research','reduced'):
   m=q[level]
   print(level, 'approach',round(m['approachMps'],2),'ankle',*[str(round(a['speed'],2))+'/'+str(round(a['brake'],1)) for a in m['ankle']],'lever',round(m['leverMm'],2),'tipB',*[round(a['brake'],1) for a in m['tip']])
