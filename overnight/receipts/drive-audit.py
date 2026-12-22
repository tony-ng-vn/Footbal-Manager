"""Post-test sensitivity of frozen outcomes, no new simulation or threshold selection."""
import json,hashlib,math,statistics
from pathlib import Path
D=Path(__file__).resolve().parent
src=D.parent/'body/next-touch'
def degrees(a):return math.degrees(math.atan2(a[1],a[0]))
def run(group):
 raw=(src/(group+'.json')).read_bytes()
 data=json.loads(raw);g=data['rows'];n=8 if group=='validation' else 32
 assert len(g)==n==len({r["case"]["seed"] for r in g})
 out={'sha256':hashlib.sha256(raw).hexdigest(),'arms':{}}
 for name in ['passive','recovery','cancel','primary','contrary']:
  a=[q[name] for q in g]
  fall=[x['fall_ms'] is not None for x in a]
  start=[q['passive']['fall_ms'] is not None for q in g]
  res=dict(falls=sum(fall),added=sum(f and not b for f,b in zip(fall,start)),saved=sum(not f and b for f,b in zip(fall,start)),
           early=statistics.median(x['slip_500_mm'] for x in a),full=statistics.median(max(x['soles_mm']) for x in a),
           unseen_at_500=sum(max(x['soles_mm'])>50 and x['slip_500_mm']<=50 for x in a))
  assert res['falls']==data['summary'][name]['falls']
  good=[]
  if name in ('primary','contrary','cancel'):
   for q in g:
    row=q[name];s=row['score']
    if not s['supported']:continue
    assert row['intended'] and row['recovery_ms'] is not None and row['fall_ms'] is None and max(row['soles_mm'])<=50 and s['plant_N']>=.35*75*9.81
    target=s['lane_deg']
    wrap=lambda angle:abs((angle-target+180)%360-180)
    unit=(math.cos(math.radians(target)),math.sin(math.radians(target)))
    project=lambda v:sum(a*b for a,b in zip(v[:2],unit))
    extra=[x-y for x,y in zip(s['active_Ns'],s['passive_Ns'])]
    assert math.dist(extra,s['extra_Ns'])<1e-6 and math.dist([.43*(x-y) for x,y in zip(s['exit_mps'],s['passive_mps'])],s['extra_momentum_Ns'])<1e-6
    worst=max(wrap(degrees(extra)),wrap(degrees(s['exit_mps'])))
    assert worst<=12 and project(extra)>=.2 and project(s['extra_momentum_Ns'])>=.2 and project(s['exit_mps'])>=1
    assert s['free_ms']>=40 and s['peak_gap_mm']>=5 and s['active_ms']>=10 and s['positive_J']>.05 and s['boot_along_mps']>=.3
    good.append([q['case']['seed'],round(worst,4),row['settled_ms']])
  res['good']=good
  out['arms'][name]=res
  print(group,name,res['falls'],res['added'],res['saved'],res['unseen_at_500'],good)
 return out
with_data={g:run(g) for g in ['validation','final']}
with (D/'drive-check.json').open('x') as f:json.dump(with_data,f,indent=2)
