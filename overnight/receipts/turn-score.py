"""Measure the feasible static approach to a carry or pass on archived observations."""
from pathlib import Path
import runpy,gzip,math,sys,json,cmath,statistics,collections
from afterplay import digest,unz,read,D,median,dot
from retention import SEEDS
geom=runpy.run_path(str(D/'turn-geometry.py'))
post=runpy.run_path(str(D/'post-score.py'))
restricted,turnwhole,swivel,radial,wrap,unit=(geom[k] for k in ['restricted','turnwhole','swivel','radial','wrap','unit'])
def z(q):return complex(q['x'],q['y'])
def vel(q):return complex(q['vx'],q['vy'])
def angle(a,b):return abs(wrap(a-b))
def deg(v):return math.degrees(v)
def med(items):
 a=[v for v in items if v is not None]
 return round(median(a),5) if a else None
def cat(q):
 x=q['pose']
 if x['reason']=='Get behind the ball to carry.':return 'prepCarry'
 if x['reason']=='Get behind the ball to pass.':return 'prepPass'
 if x['action']=='carry':return 'carry'
 if x['action']=='pass':return 'pass'
 return None
def make(e,idx):
 f=e['frames'];q=f[idx];r=q['pose'];s=q['observation']['self'];b=q['observation']['ball'];k=cat(q)
 assert k and r.get('aim') and b and b['age']==0 and q['restart'] is None
 assert s['id']==e['source']['label']['actor'] and z(q)==z(s)
 ray=z(b)-z(s);exit=z(r['aim'])-z(b)
 assert abs(ray)>0 and abs(exit)>0
 bearing=cmath.phase(ray);facing=cmath.phase(exit);d=abs(ray)
 turn=wrap(facing-bearing)
 around=abs(turn)>1 and d<2
 across=abs(d*math.sin(turn))
 lined=not around and abs(turn)<.5 and across<.2
 approach=lined and d<=2.2
 actual=k in ['carry','pass']
 assert approach==actual and (r['swing']>0)==actual, (e['source']['label'],idx,k,turn,across,d)
 if not actual:assert angle(r['facing'],bearing if around else facing)<1e-9
 elif k=='carry':assert angle(r['facing'],facing)<1e-9
 def err(i):
  if i<0 or i>=len(f):return None
  return deg(angle(f[i]['facing'],facing))
 def rel(i):
  if i<0 or i>=len(f):return None
  return dot(z(f[i])-z(q),unit(facing))
 oriented=ray*unit(-facing)
 gap=restricted(oriented);spin=swivel(oriented);body=turnwhole(oriented);reach=radial(oriented)
 assert abs(gap-restricted(oriented.conjugate()))<1e-10
 assert abs(spin-swivel(oriented.conjugate()))<1e-10
 assert 0<=reach<=min(spin,body)+1e-10 and max(spin,body)<=gap+1e-10
 c=ray*unit(-r['facing'])
 duration=max(0,angle(s['facing'],facing)-.2)/6
 at=(q['at']/20-e['source']['label']['time'])
 # These are retrospective measurements. The next command, next touch and truth did not enter this calculation.
 j=next((j for j in range(idx+1,min(len(f),41)) if cat(f[j]) in ['carry','pass']),None)
 aim=f[j]['pose']['aim'] if j is not None else None
 later=f[j]['observation']['ball'] if j is not None else None
 changed=bool(aim and z(r['aim'])!=z(aim)) if aim else None
 same=k=='prepCarry' and 'carry' or k=='prepPass' and 'pass' or k
 j0=next((j for j in range(idx+1,min(len(f),41)) if cat(f[j])==same),None)
 hits=[h for h in e['events'] if h['time']>=q['at']/20 and h['time']<=e['source']['label']['time']+1.2 and h['kind'] in ('strike','touch')]
 deflection=abs(z(q['foot'])-z(s)-.4*unit(s['facing']))
 return dict(label=e['source']['label'],k=k,tick=q['at'],t=at,chosen=r.get('chosenAt'),d=d,aimDist=abs(exit),turn=deg(abs(turn)),across=across,heading=err(idx),prev600=err(4),prev400=err(8),before=err(16),after=err(idx+4),fromContact=dot(z(q)-z(f[16]),unit(facing)),along200=rel(idx+4),ask=abs(z(r['target'])-z(s)),askAlong=dot(z(r['target'])-z(s),unit(facing)),speed=abs(vel(s)),trueNear=abs(z(q['opponent'])-z(s)),seenNear=min((abs(z(a)-z(s)) for a in q['observation']['rival']),default=None),turnS=duration,
   reason='around' if around else 'angle' if abs(turn)>=.5 else 'lateral' if across>=.2 else 'far' if d>2.2 else 'lined',
   gap=gap,spin=spin,body=body,reach=reach,overlap=abs(z(q['foot'])-z(b))<.21-1e-9,deflection=deflection,height=q['ball']['z'],cmdGap=restricted(c),
   next=cat(f[j]) if j is not None else None,sameActionDelay=(j0-idx)/20 if j0 is not None else None,nextDelay=(j-idx)/20 if j is not None else None,changed=changed,
   nextExit=deg(angle(cmath.phase(z(aim)-z(later)),facing)) if later else None,
   nextID=hits[0]['player'] if hits else None,
   hitsSame=any(h['kind']=='strike' and h['action']==same and h['player']==s['id'] for h in hits),
   hitsFirst=bool(hits and hits[0]['player']==s['id'] and hits[0]['kind']=='strike' and hits[0]['action']==same))
def cases():
 verified=post['readall']()
 entries=[]
 for seed in SEEDS:
  for e in unz(f'post-{seed}.json.gz')['episodes']:
   s=e['source']
   complete=not s.get('skip');clear=complete and not s['earlyEvent']
   assert s['label']==verified[len(entries)]['label']
   data=[make(e,j) for j in range(17,min(len(e['frames']),41)) if cat(e['frames'][j])]
   live=e['frames'][17:41]
   assert (len(live)==24)==complete
   entries.append(dict(label=s['label'],eligible=clear,frames=len(live),unknown=sum(not q['observation']['ball'] for q in live),noAim=sum(not q['pose'].get('aim') for q in live),actions=data))
 assert len(entries)==128 and sum(x['eligible'] for x in entries)==98
 return entries
def measure(allrows):
 count=lambda fn:sum(bool(fn(x)) for x in allrows)
 md={k:med([r[k] for r in allrows]) for k in ('t','d','aimDist','across','turn','heading','prev600','prev400','before','after','fromContact','along200','ask','askAlong','speed','trueNear','seenNear','turnS','gap','spin','body','reach','cmdGap','sameActionDelay','nextDelay','nextExit')}
 return dict(n=len(allrows),differentPlayers=len(set(r['label']['actor'] for r in allrows)),missingRival=count(lambda r:r['seenNear'] is None),reason=dict(collections.Counter(r['reason'] for r in allrows)),
  next=dict(collections.Counter(r['next'] or 'none' for r in allrows)),changes=count(lambda r:r['changed']),sameAction=count(lambda r:r['sameActionDelay'] is not None),oppose=count(lambda r:r['askAlong']<0),hitsSame=count(lambda r:r['hitsSame']),hitsFirst=count(lambda r:r['hitsFirst']),overlap=count(lambda r:r['overlap']),up=count(lambda r:r['height']>.12),deflect=count(lambda r:r['deflection']>.001),yawOver200=count(lambda r:r['turnS']>.2),goalWithin11=count(lambda r:r['heading']<=math.degrees(.2)),
  gapCounts={str(mm):{k:count(lambda r:r[k]<=mm/1000) for k in ('gap','spin','body','reach','cmdGap')} for mm in (10,20,50,100,200,400)},med=md)
def main():
 entries=cases()
 result={}
 for sub,sel in [('all',entries),('early',[e for e in entries if not e['eligible']]),('clear',[e for e in entries if e['eligible']])]:
  group=dict(n=len(sel),frames=sum(e['frames'] for e in sel),missingBall=sum(e['unknown'] for e in sel),noAim=sum(e['noAim'] for e in sel))
  for key in ('prepCarry','carry','prepPass','pass'):
   seq=[[r for r in x['actions'] if r['k']==key] for x in sel]
   first=[a[0] for a in seq if a]
   group[key]=dict(first=measure(first),ticks=measure([r for a in seq for r in a]))
   if sub=='clear':
    print(key,len(first),group[key]['ticks']['n'],group[key]['first']['reason'],group[key]['first']['gapCounts']['50'],group[key]['first']['next'])
  result[sub]=group
 data=dict(summary=result,records=entries,source=digest(Path(__file__).read_bytes()),geometry=digest((D/'turn-geometry.py').read_bytes()))
 b=gzip.compress(json.dumps(data,separators=(',',':'),allow_nan=False).encode(),mtime=0)
 p=D/'turn-frames.json.gz';s=D/'turn-summary.json'
 if '--save' in sys.argv:
  assert not p.exists() and not s.exists()
  with p.open('xb') as f:f.write(b)
  with s.open('x') as f:json.dump(result,f,indent=1)
 else:
  assert p.read_bytes()==b and read(s.name)==result
if __name__=='__main__':main()
