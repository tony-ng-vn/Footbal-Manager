"""Which way could this runner have been preparing to turn? Conditional geometry only."""
from pathlib import Path
import math,cmath,json,sys,runpy
from statistics import median
from collections import Counter
from afterplay import D,unz,read,digest
from retention import SEEDS
def pos(q):return complex(q['x'],q['y'])
def vel(q):return complex(q['vx'],q['vy'])
def unit(th):return cmath.rect(1,th)
def heading(z):
 return cmath.phase(z) if abs(z)>1e-8 else None
def wrap(t):return math.remainder(t,math.tau)
def error(a,b):return None if a is None or b is None else math.degrees(abs(wrap(a-b)))
def meanhalf(a):
 x=[v for v in a if v is not None]
 return round(median(x),5) if x else None
def guesses(belief,command,sign):
 # No later target, contact time, actual ball, unseen opponent, sample label or future motion.
 player,ball=belief['self'],belief['ball']
 motion=vel(ball) if ball else 0j
 goal=complex(52.5*sign,0)
 return dict(facing=player['facing'],command=command['facing'],field=heading(goal-pos(player)),
             motion=heading(motion),aim=heading(pos(command['aim'])-pos(ball)) if command.get('aim') and ball else None)
def mirror(q):
 if q is None:return None
 r=dict(q)
 for k in ('x','vx'):
  if k in r:r[k]*=-1
 if 'facing' in r:r['facing']=math.pi-r['facing']
 if 'aim' in r:r['aim']=mirror(r['aim'])
 return r
def compare(e,key,row):
 f=e['frames'];j=row['tick']-e['t']+16
 assert 17<=j<=40 and f[j]['at']==row['tick']
 label=heading(pos(f[j]['pose']['aim'])-pos(f[j]['observation']['ball']))
 assert label is not None
 sign=1-2*f[0]['observation']['self']['team']
 times=[]
 for k in (4,8,12,16):
  q=f[k];b=q['observation'];r=q['pose'];s=b['self'];v=b['ball'];end=f[16]
  assert b['self']['team']==(0 if row['label']['actor'].startswith('home-') else 1)
  g=guesses(b,r,sign)
  rev=guesses(dict(self=mirror(s),ball=mirror(v)),mirror(r),-sign)
  for name,d in g.items():
   if d is None:assert rev[name] is None
   else:assert abs(error(d,label)-error(rev[name],math.pi-label))<1e-9
  rem=(16-k)/20
  lim=rem*6
  delta=max(-lim,min(lim,wrap(g['field']-s['facing'])))
  turned=s['facing']+delta
  assert abs(wrap(turned-s['facing']))<=lim+1e-10
  spot=pos(end)+.4*unit(turned)
  natural=pos(end)+.4*unit(end['facing'])
  if not rem:assert abs(spot-natural)<1e-12
  times.append(dict(lead=rem,field=g['field'],facing=g['facing'],actualAction=r['action'],fresh=bool(v and v['age']==0),
       age=v.get('age') if v else None,rival=any(t['age']<=.3 for t in b['rival']),
       err={name:error(x,label) for name,x in g.items()},
       turned=error(turned,label),delta=abs(spot-natural),before=abs(pos(end['ball'])-natural),after=abs(pos(end['ball'])-spot),
       reached=error(turned,g['field'])<1e-6))
 return dict(label=row['label'],startTick=e['t'],target=label,kind=key,choiceTick=row['chosen'],requestTick=row['tick'],changed=row['changed'],
    hit=row['hitsSame'],times=times,actual=error(f[16]['facing'],label))
def group(data,k):
 a=[x['times'][k] for x in data]
 out=dict(n=len(a),fresh=sum(x['fresh'] for x in a),rival=sum(x['rival'] for x in a),actions=dict(Counter(x['actualAction'] for x in a)))
 for name in ['facing','command','motion','field','aim']:
  v=[x['err'][name] for x in a if x['err'][name] is not None]
  out[name]=dict(valid=len(v),median=meanhalf(v),within30=sum(x<=30 for x in v),within45=sum(x<=45 for x in v),wrong90=sum(x>90 for x in v))
 out.update(actual=meanhalf(x['actual'] for x in data),turned=meanhalf(x['turned'] for x in a),
  closer=sum(x['turned']+1e-6<q['actual'] for x,q in zip(a,data)),farther=sum(x['turned']>q['actual']+1e-6 for x,q in zip(a,data)),
  reached=sum(x['reached'] for x in a),bootMoved=meanhalf(x['delta'] for x in a),before=meanhalf(x['before'] for x in a),after=meanhalf(x['after'] for x in a),
  movedMoreThanRadius=sum(x['delta']>.11 for x in a),earlier=sum(x['choiceTick'] is not None and x['choiceTick']<=x['startTick']-round(a[0]['lead']*20) for x in data))
 return out
def main():
 base=unz('turn-frames.json.gz')
 assert base['source']==digest((D/'turn-score.py').read_bytes())
 cases=[e for seed in SEEDS for e in unz(f'post-{seed}.json.gz')['episodes']]
 keep=[]
 for x,e in zip(base['records'],cases,strict=True):
  assert x['label']==e['source']['label']
  seen=set()
  for row in x['actions']:
   if row['k'] in seen:continue
   seen.add(row['k'])
   keep.append(dict(compare(e,row['k'],row),eligible=x['eligible']))
 summary={}
 for sub,z in [('all',keep),('clear',[d for d in keep if d['eligible']])]:
  for kind in ['prepCarry','prepPass','carry','pass']:
   a=[d for d in z if d['kind']==kind]
   stats=summary[sub+'-'+kind]=[group(a,i) for i in range(4)]
   if sub=='clear':
    print(kind,len(a),'field',stats[0]['field'],'boot',stats[0]['bootMoved'],stats[0]['movedMoreThanRadius'])
 data=dict(summary=summary,source=digest(Path(__file__).read_bytes()),records=keep)
 f=D/'turn-early.json'
 if '--save' in sys.argv:
  with f.open('x') as o:json.dump(data,o,separators=(',',':'),allow_nan=False)
 else:assert data==read(f.name)
if __name__=='__main__':main()
