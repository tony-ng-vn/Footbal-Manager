"""Extract a single step and independently bisect the recorded opponent entry.
There is no integration, impulse, controller or pose adjustment here.
"""
from pathlib import Path
import gzip,json,math,sys
out=Path(__file__).resolve().parent
archive={r['name']:r for r in map(json.loads,gzip.open(out/'replay'/'residual-9868816.jsonl.gz'))}
def get(suffix):return archive['9868816-Right-'+suffix]
def extract(r):
 h,raw=r['hits']
 cut=r['invalid'];k=h['k']
 p,side,part=cut['marker'].split('/')
 assert r['stop']==None and r['measure']['risk']==None
 assert k==cut['k'] and raw['k']==k+1 and raw['fraction']==0 and raw['player']==p
 assert h['player']!=p
 j=[p['config']['id'] for p in r['players']].index(p)
 frames=r['frames'][k:k+2]
 a,b=(v['poses'][j]['boots'][int(side=='Right')][part] for v in frames)
 start,end=h['outgoing']['position'],frames[1]['ball']['position']
 f=h['fraction']
 # Evaluate only the recorded relative line on the outgoing piece.
 def separation(t):
  q=(t-f)/(1-f)
  v=[(1-q)*start[c]+q*end[c]+(.11 if c=='z' else 0)-((1-t)*a[c]+t*b[c]) for c in 'xyz']
  return math.hypot(*v)-.165
 lo,hi=f,1
 assert separation(lo)>0>separation(hi)
 for i in range(55):
  m=(hi+lo)/2
  if separation(m)>0:lo=m
  else:hi=m
 assert abs(hi-cut['fraction'])<1e-10
 assert abs(separation(1)-raw['gap'])<1e-12
 assert abs(h['time']-(k+f)/120)<1e-12
 assert all(abs((h['end'][c]-h['start'][c])*120-h['velocity'][c])<1e-12 for c in 'xyz')
 return dict(name=r['name'],k=k,firstPlayer=h['player'],firstTime=h['time'],other=cut['marker'],
    otherGapAtFirstMm=1000*separation(f),entryFraction=hi,entryTime=(k+hi)/120,
    deltaUs=(hi-f)*1e6/120,subdivision=r['measure']['sub']['fault'],firstDeep=r['measure']['firstDeep'],
    nextRawTime=raw['time'],gapAtNextMm=1000*separation(1),rootMin=r['measure']['root'])
a=get('active')
assert a['hits'][0]==get('aloneB')['hits'][0]
assert get('outward')['hits'][0]==get('solo')['hits'][0]==get('stride')['hits'][0]
assert a['frames']==get('fixed')['frames']
assert [r['poses'][0] for r in a['frames']]==[r['poses'][0] for r in get('solo')['frames']]
assert [r['poses'][1] for r in a['frames']]==[r['poses'][0] for r in get('aloneB')['frames']]
results=[extract(r) for r in archive.values() if r['invalid']]
assert len(results)==6
k=a['hits'][0]['k']
sample=dict(schema='encounter-witness/1',hz=120,ballRadius=.11,markerRadius=.055,units='metres and seconds, pitch z up, ball z at bottom',
 name=a['name'],frames=a['frames'][k:k+2],interval=a['checks'][k],first=a['hits'][0],
 invalid=a['invalid'],nextDiagnostic=a['hits'][1],checks=results)
path=out/'solver-witness.json'
if '--check' in sys.argv:assert json.loads(path.read_text())==sample
else:path.write_text(json.dumps(sample,indent=2)+'\n')
for x in results:
 print(x['name'],'other gap at first mm',x['otherGapAtFirstMm'],'entry',x['entryTime'],'delay us',x['deltaUs'],'gap next mm',x['gapAtNextMm'],'refined',x['subdivision']['time'] if x['subdivision'] else None)
