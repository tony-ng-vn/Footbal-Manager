from pathlib import Path
import json
d=Path(__file__).parent
q=json.loads((d/'report.json').read_text())
def r(x):
 return '-' if x is None else str(round(x,4))
def changes(m):
 return '%s>%s +%s-%s'%(m['stock'],m['arm'],len(m['gain']),len(m['loss']))
for name in ('paired','controlled'):
 for tag,x in q[name].items():
  print(name,tag,x['selected'],x['seeds'],x.get('skipped',x.get('excluded')),x['lateMissing'],x.get('velocityPairs'),x.get('velocityErrors'))
  for arm,p in x['results'].items():
   m=p['matrix']; c=p['onApproach']; a=p['atTick']; w=p['retained']
   print(arm,p['eligible'],'edited',p['activeFirst'],p['activeLater'],'first',changes(m['namedFirst']),'team',changes(m['teamNext']),'both',changes(m['playedOn']),'move',changes(m['movingOn']),
    'rival',len(p['threatened']),len(p['turnover']),'kept',w['pairs'],r(w['meanAlong']),w['ahead10'],w['behind10'],'paired',r(c['namedMeanAlongM']),r(c['namedMeanSpeedDelta']),
    'gap',r(c['medianGapM']),'actions',a['differentAction'],'forecast',p['matchedForecasts'],*[r(v) for v in a['forecast250M']], 'whistle',p['firstWhistled'])
   if p['threatened'] or p['turnover']:print('  threats',p['threatened'],'turnover',p['turnover'],'both',p['firstAndPlayToRival'])
for side,x in q['continuous'].items():
 for arm in ('stock','trial'):
  print(side,arm,{k:v for k,v in x[arm].items() if k!='byStart'})
 print('diff',x['firstDifferences'])
