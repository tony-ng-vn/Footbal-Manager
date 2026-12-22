from pathlib import Path
import json,gzip
p=Path(__file__).parent
def get(f):
 q=p/(f+'.json')
 if q.is_file():return json.loads(q.read_text())
 return json.loads(gzip.open(str(q)+'.gz').read())
rows=[]
for f in ['verified-dev','verified-anchor','follow-on']:
 info=get(f+'-live')
 raw=get(f+'-live-raw')
 for r,rr in zip(info,raw):
  labels=[(e['kind'],e.get('player'),round(e['time'],7))for e in rr['events'] if e['time']>=10.5]
  t=dict(seed=r['seed'],model=r['name'],seconds=r['seconds'],hash=r['sampleHash'],eventHash=r['eventHash'],changedCalls=len(r['sameTape']),directLabels=len(r['changeKinds']),contacts=r['summary']['raw'],peak=r['summary']['peak']['peak'],strikes=r['summary']['powered'],high=r['summary']['high'],early=r['summary']['early'],prior=r['summary']['preload'],sameOrder=r['sameOrder'],labels=labels)
  rows.append(t)
  print(t['seed'],t['model'],t['hash'][:6],t['contacts'],t['strikes'],t['peak'],t['directLabels'],t['sameOrder'])
  if f=='follow-on'and t['model']in ['stock','catch','unified']:print(' ',labels)
for r in get('witnesses'):
 if r['step']!=33:continue
 for s in r['shots']:
  if s['name']in ('stock','unified'):
   print(s['name'],[(round(g['u'],6),[(h['id'],h['kind'],round(1e6*h['gap'],3),round(h['size'],3))for h in g['loads']])for g in s['groups']])
(p/'verified-live-comparison.json').write_text(json.dumps(rows,indent=2)+'\n')
