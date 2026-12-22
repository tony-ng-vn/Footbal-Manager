import os,json,statistics,collections,math,gzip
from pathlib import Path
out=Path(__file__).parent/'frozen'
def read(g):
 return [json.loads(line) for line in gzip.open(out/(g+'.jsonl.gz'))]
def totals(g):
 return json.loads((out/(g+'.json')).read_text())
def fmt(v):
 if isinstance(v,float): return round(v,3)
 return v
def stat(a):
 if not a: return []
 return [len(a),fmt(min(a)),fmt(statistics.median(a)),fmt(max(a))]
if __name__=='__main__':
 for g in ['controls','validation','final','broad']:
  s=totals(g)
  print(g,s['draws'])
  for k in ['stride','fixed','chosen']:
   t=s[k];print(k, *(f'{f}={t[f]}' for f in ['go','decline','launched','driven','credit','paired','sustained','passiveRaw','activationsFailed','noContact','launchedMiss','strideTouches','firstOutsideSwing','unsupported','materialFailed','launchedUnsupported','heel','opposite','offTime','weak','repeated','impulses','recoveryFailed','missingNext','replantShift']))
  for k in ['vsFixed','vsFixedPairs','vsStrideRaw','vsStridePairs']:
   v=s[k]; print(k,(v['gains'],v['losses'],v['net']),'examples',v['gained'][:2],v['lost'][:2])
  if g not in ['final','broad']: continue
  for k in ['fixed','chosen']:
   print(k,'stats credited')
   v=s[k]['creditedStats']
   print(' '.join(f'{f}={fmt(val["median"])}/{fmt(val["max"])}' if isinstance(val,dict) and val.get('n') else f'{f}={val}' for f,val in v.items()))
   print('outcomes',s[k]['outcomes'])
   print('whole-run maxima',{n:fmt(x['max']) for n,x in s[k]['runStats'].items()})
  a=read(g)
  print('net material by delay, chosen minus fixed', {k:sum(int(r['chosen']['credit'])-int(r['fixed']['credit']) for r in a if r['input']['delay']==k) for k in range(4)})
  print('gains from',collections.Counter(r['fixed']['status']+' '+r['fixed']['result'] for r in a if r['chosen']['credit'] and not r['fixed']['credit']))
  print('losses to',collections.Counter(r['chosen']['status']+' '+r['chosen']['result'] for r in a if not r['chosen']['credit'] and r['fixed']['credit']))
  print('chosen go',s['chosen']['ticks'],'credit',s['chosen']['creditedTicks'])
