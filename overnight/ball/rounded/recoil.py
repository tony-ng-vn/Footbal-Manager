from pathlib import Path
import json,sys,math
p=Path(__file__).parent
rows=[]
for r in json.load(open(p/'qualified-paths.json')):
 if r['model'] not in ('unified','precise','cylinder'):continue
 g=r['groups'][0];step=g['step'];u=g['u']
 nextSeg=next(t for t in r['segments'] if t['step']==step and t['lo']==u and t['hi']>u)
 pairs=[]
 for h in g['loads']:
  path=next(k for k in nextSeg['sweeps'] if k['id']==h['id'])
  time=(nextSeg['hi']-nextSeg['lo'])/120
  velocity=[(path['b'][k]-path['a'][k])/time for k in ['x','y']]
  mass=2.5
  delta=[mass*(velocity[i]-h['swept'][k])+h['J'][k] for i,k in enumerate(['x','y'])]
  pairs.append(dict(id=h['id'],normal=h['normal'],J=h['J'],incoming=h['swept'],private=velocity,separating=h['after'],
        residualNs=math.hypot(*delta),startGap=path['start']['gap'],endGap=path['end']['gap']))
 residual=math.sqrt(sum((sum(h['J'][k]for h in g['loads'])-.43*(g['out']['velocity'][k]-g['q']['velocity'][k]))**2 for k in 'xyz'))
 row=dict(model=r['model'],k=r['c']['k'],time=g['time'],firstUnforced=r['firstTouch'],ballResidualNs=residual,pairs=pairs,maxFootResidualNs=max(t['residualNs'] for t in pairs),normalZ=pairs[0]['normal']['z'],before=g['q']['velocity'],after=g['out']['velocity'],W=g['W'],dK=g['dK'])
 rows.append(row)
 print(row['model'],row['k'],residual,row['maxFootResidualNs'])
 assert residual<1e-6 and row['maxFootResidualNs']<1e-10
(p/'recoil.json').write_text(json.dumps(rows,indent=2)+'\n')
