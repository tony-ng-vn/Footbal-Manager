"""Identify which moving surface is entered after the first impulse of a step."""
from pathlib import Path
import csv,io,collections as c,gzip,json,sys
root=Path(__file__).resolve().parent
observed=[]
def append(g,key,side,arm,m):
 t=m['invalid']
 if not t or t.get('cause',t['reason'])!='missed residual entry':return
 h=next(h for h in m['events'] if h['k']==t['k'])
 actor,leg,part=t['marker'].split('/')
 who={'home-8':'A','away-8':'B'}[actor]
 what='opponent' if who!=h['who'] else 'other boot' if h['side']!=leg else 'other marker' if h['part']!=part else 'same marker'
 following=next((f for f in m['events'] if f['k']>h['k']),None)
 assert h['time']<=t['time']<=(t['k']+1)/120+1e-12
 zero=following and following['k']==t['k']+1 and following['fraction']==0
 same=zero and (following['who'],following['side'],following['part'])==(who,leg,part)
 observed.append(dict(group=g,key=key,side=side,arm=arm,step=t['k'],type=what,hitTime=h['time'],entryTime=t['time'],
    deltaMs=1000*(t['time']-h['time']),first=h['who']+'/'+h['side']+'/'+h['part'],entered=t['marker'],
    nextZero=bool(zero),nextZeroSame=bool(same),nextZeroSameGap=following['gapMm'] if same else None,
    everDeep=bool(m['firstDeep']),minMm=m['minGapMm']))
for g in ('validation','broad','return','open'):
 for row in map(json.loads,gzip.open(root/'frozen'/(g+'.jsonl.gz'))):
  for arm,m in row.items():
   if isinstance(m,dict) and 'events' in m:append(g,row['key'],row['side'],arm,m)
assert len(observed)==168
main=observed[:]
for row in json.load(gzip.open(root/'round16.json.gz')):
 append('offset',f"{row['i']}_{row['j']}",row['side'],'stride',row['stride'])
for label,values in [('frozen',main),('sensitivity',observed[len(main):])]:
 print(label,len(values),c.Counter(r['type'] for r in values))
 for kind in sorted(set(r['type'] for r in values)):
  v=[r for r in values if r['type']==kind]
  print(kind,'at impulse',sum(not r['deltaMs'] for r in v),'next zero',sum(r['nextZero'] for r in v),
      'on same',sum(r['nextZeroSame'] for r in v),'below 2',sum(r['nextZeroSame'] and abs(r['nextZeroSameGap'])<=2 for r in v),
      'never deep',sum(not r['everDeep'] for r in v))
f=io.StringIO()
w=csv.DictWriter(f,fieldnames=list(observed[0]),lineterminator='\n')
w.writeheader()
w.writerows(observed)
p=root/'residuals.csv'
if '--check' in sys.argv:assert p.read_text()==f.getvalue()
else:p.write_text(f.getvalue())
