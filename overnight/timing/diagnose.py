import os,json,gzip,statistics,collections,sys
from pathlib import Path
root=Path(__file__).parent
def load(d,g):
 with gzip.open(root/d/(g+'.jsonl.gz')) as f: return [json.loads(x) for x in f]
def fmt(val):
 if isinstance(val,(float,int)): return round(val,3)
 return val
def stats(arr):
 if not arr: return '0'
 return (len(arr),fmt(min(arr)),fmt(statistics.median(arr)),fmt(max(arr)))
for g in ['dev','stress']:
 a=load(sys.argv[1],g)
 print(g, 'losses by reason',collections.Counter((r['chosen']['exit']['reason'],r['chosen']['result']) for r in a if r['fixed']['credit'] and not r['chosen']['credit']))
 for k in ['fixed','chosen']:
  b=[r[k] for r in a]
  print(k,'slip all launched',stats([r['trajectory']['phaseSlipMs'] for r in b if r['trajectory'] and r['launched']]),'support slip',stats([r['trajectory']['phaseSlipMs'] for r in b if r['credit']]),'err',stats([r['trajectory']['forecastSlipMs'] for r in b if r['credit'] and k=='chosen']))
  print('passing phase',stats([(r['first']['phase']+(0 if r['side']=='Right' else .5))%1 for r in b if r['credit']]),'material fail phase',stats([(r['first']['phase']+(0 if r['side']=='Right' else .5))%1 for r in b if r['result']=='material failed']))
 print('eg lost preferred, R. key dist speed phase delay fixedSlip forecast(tick,offsetMs,lane,ready,phase) chosen result')
 for r in [r for r in a if r['fixed']['credit'] and not r['chosen']['credit'] and r['side']=='Right'][:10]:
  i=r['input']
  print(r['key'],*[fmt(i[p]) for p in ['distance','speed','phase','delay']],round(r['fixed']['trajectory']['phaseSlipMs']),[(d['tick'],round(d['forecast']['offset']*1000),round(d['forecast']['laneError']*100),int(d['forecast']['ready']),round(d['forecast']['phase'],2)) for d in r['decisions'][-4:] if d['forecast']], r['chosen']['result'])
 if len(sys.argv)>2:
  cold=load(sys.argv[2],g)
  for k in ['credit','driven','sustained','went']:
   print(k,'gains/losses vs prior',sum(int(x['chosen'][k] and not y['chosen'][k]) for x,y in zip(a,cold)),sum(int(not x['chosen'][k] and y['chosen'][k]) for x,y in zip(a,cold)))
