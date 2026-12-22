import json,gzip,sys,os
from pathlib import Path
from collections import Counter
D=Path(os.environ['A'])
def raw(name):
 with gzip.open(D/(name+'.jsonl.gz'),'rt') as f:
  return [json.loads(x) for x in f]
def read(name):return json.loads((D/(name+'.json')).read_text())
def show(name):
 s=read(name);rows=raw(name);print(name,s['draws'])
 for arm,q in s['totals'].items():
  print(arm,q['launched'],'launch',q['raw'],'raw',q['activeToe'],'active toe', q['first'],'first',q['forward'],'forward',q['sustained'],'sustained',q['later'],'later',q['next'],'next',q['shortSupport'],'plant',q['longSupport'],'long',q['skinOver5'],'skin',q['causes'])
  print('   ',q['exits'])
 for pair,c in s['deltas'].items():
  if pair.split('-')[0] in ('clock','meet','drive','settle') and pair.split('-')[1] in ('clock','original','stride','meet'):
   print(' ',pair,' '.join(f"{k} +{len(v['gains'])}/-{len(v['losses'])}" for k,v in c.items()))
 def label(r):
  h=r['hits']
  s='+' if r['forward'] else 'x' if r['check']['cutoff'] else '*' if h else '-'
  return ('%s%s%s%s'%(s, '!' if r['next'] else ' ', str(r['exit']['tick']).rjust(2) if r['launched'] else '  ',(h[0]['side'][0]+h[0]['part'][0]+(' %.3f'%h[0]['time'])) if h else ' %6d '%round(r['check']['nearest']['gapMm'])))
 if '--only' not in sys.argv:
  for row in rows[::2]:
   print(row['key'].ljust(17),' '.join(label(q) for q in row['results'].values()))
if __name__=='__main__':
 for name in sys.argv[1:]:
  if not name.startswith('--'):show(name)
