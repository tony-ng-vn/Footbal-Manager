"""Post-freeze reports only. Read the frozen rows, never rescore an opening for selection."""
from summary_counts import read,totals,stat
import json,collections,csv,math
from pathlib import Path
out=Path(__file__).parent
report={}
def changes(a,metric):
 g=[r for r in a if metric(r['chosen']) and not metric(r['fixed'])]
 l=[r for r in a if metric(r['fixed']) and not metric(r['chosen'])]
 return dict(gains=len(g),losses=len(l),net=len(g)-len(l),chosen=sum(metric(r['chosen']) for r in a),fixed=sum(metric(r['fixed']) for r in a))
def count(a,cond):return sum(1 for r in a if cond(r))
def sensitivity(a,mm):
 def eligible(r):
  rig=r['support']['rig']
  return bool(r['driven'] and rig and rig['contactMm'] is not None and rig['contactMm']<=mm)
 return changes(a,eligible)
def summary(rows):
 c=[r for r in rows if r['credit']]
 h=[r for r in rows if r['first']]
 contacts=[v for r in h for v in [r['first'],*r['extra']]]
 h2=[v for r in h for v in r['extra']]
 return dict(credited=len(c),right=count(c,lambda r:r['side']=='Right'),left=count(c,lambda r:r['side']=='Left'),
  exits=collections.Counter(r['exit']['reason'] for r in rows),choices=collections.Counter(r['status'] for r in rows),
  missingAnchorLaunched=count(h,lambda r:r['launched'] and not r['support']['anchored']),
  materialFailedLaunched=count(h,lambda r:r['launched'] and r['support']['anchored'] and not r['support']['rig']['through']),
  launchedWrong=count(h,lambda r:r['launched'] and r['first']['side']!=r['side']),
  sameLegOutsideSwing=count(h,lambda r:r['launched'] and r['first']['side']==r['side'] and not r['active']),
  nonLaunchWrong=count(h,lambda r:not r['launched'] and r['first']['side']!=r['side']),
  noLaunchHits=count(h,lambda r:not r['launched']),impulses=len(contacts),additional=len(h2),
  firstAbsGapMm=stat([abs(r['first']['gapMm']) for r in h]),
  noContactGapMm=stat([r['gapMm'] for r in rows if not r['first']]),
  largestCount=max(len(r['extra'])+1 for r in h),zeroFraction=count(contacts,lambda v:v['fraction']==0),
  laterGapMm=stat([v['gapMm'] for v in h2]),returnAfter800=count(c,lambda r:r['recovery']['rejoin'] is None or r['recovery']['rejoin']>.80000001),
  supportedUnshiftedBackIn800=count(c,lambda r:r['sustained'] and r['recovery']['plantLagMs']==0 and r['recovery']['plantShiftMm']==0 and r['recovery']['rejoin']<=.80000001),
  missOrContactHalfSecond=stat([r['recovery']['travel'] for r in rows if r['recovery']['travel'] is not None]),
  minSpeed=stat([r['recovery']['minSpeed'] for r in rows]),
  creditedFirstAbsPhaseMs=stat([abs(r['trajectory']['phaseSlipMs']) for r in c]),
  creditedAbsTimeErrorMs=stat([abs(r['trajectory']['forecastSlipMs']) for r in c if r['trajectory']['forecastSlipMs'] is not None]),
  creditedLateMarker50=count(c,lambda r:r['support']['span50']['maxMm']>5),
  creditedStepDistanceM=stat([r['recovery']['travel'] for r in c]),
  creditedGapMm=stat([abs(r['first']['gapMm']) for r in c]),
  creditedAnyRepeats=count(c,lambda r:r['extra']),reachMm=stat([r['motion']['reachExcessMm'] for r in rows]),
  neverRejoined=count(rows,lambda r:r['recovery']['rejoin'] is None),
  fullReturnS=stat([r['recovery']['rejoin'] for r in rows if r['recovery']['rejoin'] is not None]))
def flatten(group,row,arm):
 r=row[arm]; p=r['firstSeen'] or {}; d=r['exit']; f=d.get('forecast') or {}; h=r['first'] or {}; s=r['support']; m=s['rig'] or {}; a=s.get('anchor',[None,None]); pos=h.get('position',{}); j=r['recovery']; n=j.get('next') or {}; v=n.get('plant',{}); traj=r['trajectory'] or {}
 return dict(group=group,key=row['key'],player=r['player'],side=r['side'],arm=arm,delayTicks=row['input'].get('delay',0),
 firstSeenTick=p.get('tick'),firstCaptureS=p.get('captured'),firstSeenX=(p.get('sighting')or{}).get('x'),firstSeenY=(p.get('sighting')or{}).get('y'),
 choice=d['choice'],reason=d['reason'],exitTick=d['tick'],exitS=d['time'],exitRootX=d['x'],status=r['status'],result=r['result'],raw=int(r['raw']),driven=int(r['driven']),credit=int(r['credit']),sustained=int(r['sustained']),
 forecastS=(d['time']+f['due']) if f else None,forecastX=f.get('x'),forecastY=f.get('y'),expectedPhase=f.get('phase'),forecastOffsetMs=traj.get('forecastSlipMs'),
 phaseSlipMs=traj.get('phaseSlipMs'),firstS=h.get('time'),tick=h.get('tick'),substep=h.get('substep'),fraction=h.get('fraction'),foot=h.get('side'),part=h.get('part'),
 ballX=pos.get('x'),ballY=pos.get('y'),ballBottomZ=pos.get('z'),rootX=h.get('rootX'),rootMps=r['rootSpeed'],bootMps=h.get('bootSpeed'),bootForwardMps=(h.get('at')or{}).get('x'),
 inMps=h.get('incomingSpeed'),outMps=h.get('outgoingSpeed'),exitForwardMps=(h.get('outgoing')or{}).get('x'),exitLateralMps=(h.get('outgoing')or{}).get('y'),gapMm=r['gapMm'],impulses=len(r['extra'])+int(bool(h)),
 supportSample=s['sample'],support=s['side'],anchor=int(s['anchored']),supportX=a[0],supportY=a[1],contactVertexMm=m.get('contactMm'),span58VertexMm=m.get('spanMm'),drift50Mm=(s['span50']or{}).get('maxMm'),
 fullToeMm=s.get('fullToeMm'),fullHeelMm=s.get('fullHeelMm'),plantMs=s['plantMs'],maxSpeed=r['motion']['maxSpeed'],maxStepDv=r['motion']['maxDv'],exitBrake=r['motion']['exitBrake'],
 travelM=j['travel'],minSpeed=j['minSpeed'],nextS=n.get('time'),nextRootX=n.get('rootX'),nextPlantX=v.get('x'),nextPlantY=v.get('y'),rejoinS=j['rejoin'],plantLagMs=j['plantLagMs'],plantShiftMm=j['plantShiftMm'],failures=' / '.join(r['failures']))
def write(name,rows):
 with (out/name).open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
  w.writeheader()
  for row in rows:w.writerow({k:(round(v,8) if isinstance(v,float) else v) for k,v in row.items()})
table=[]
for g in ['controls','validation','final','broad']:
 a=read(g)
 s=totals(g)
 rec=report[g]={}
 for arm in ['stride','fixed','chosen']:
  rec[arm]=summary([r[arm] for r in a])
  assert rec[arm]['credited']==s[arm]['credit']
  assert rec[arm]['missingAnchorLaunched']+rec[arm]['materialFailedLaunched']==s[arm]['launchedUnsupported']
 rec['paired']={k:changes(a,lambda r:r[k]) for k in ['driven','credit','sustained']}
 rec['creditSensitivityMm']={k:sensitivity(a,k) for k in [3,5,7]}
 assert rec['creditSensitivityMm'][5]==rec['paired']['credit']
 rec['whyGain']=collections.Counter(r['fixed']['status']+' / '+r['fixed']['result'] for r in a if r['chosen']['credit'] and not r['fixed']['credit'])
 rec['whyLoss']=collections.Counter(r['chosen']['status']+' / '+r['chosen']['result'] for r in a if not r['chosen']['credit'] and r['fixed']['credit'])
 rec['choiceHistogram']=collections.Counter(e['choice'] for r in a for e in r['decisions'])
 rec['waitReasons']=collections.Counter(e['reason'] for r in a for e in r['decisions'] if e['choice']=='wait')
 rec['byChoice']={}
 for tag,pred in [('earlier',lambda d:d['choice']=='go' and d['tick']<4),('same',lambda d:d['choice']=='go' and d['tick']==4),('later',lambda d:d['choice']=='go' and d['tick']>4),('decline',lambda d:d['choice']!='go')]:
  b=[r for r in a if pred(r['chosen']['exit'])]
  rec['byChoice'][tag]={'n':len(b),'credit':changes(b,lambda r:r['credit']),'sustained':changes(b,lambda r:r['sustained'])}
 for row in a:
  for arm in ['stride','fixed','chosen']:table.append(flatten(g,row,arm))
 print(g,rec['paired'],'wait',rec['choiceHistogram'])
 if g in ['final','broad']:
  print('sensitivity',rec['creditSensitivityMm'],'decision',rec['byChoice'])
  print('chosen',rec['chosen'])
write('all-exits.csv',table)
write('controls.csv',[row for row in table if row['group']=='controls' and row['arm']=='chosen'])
(out/'diagnostics.json').write_text(json.dumps(report,indent=2)+'\n')
