"""Reclassify first arrivals with real and simulated coordinates at matching precision."""
from pathlib import Path
from collections import Counter,defaultdict
from retention import account
import csv,hashlib,io,math,json,gzip,sys
d=Path(__file__).resolve().parent
get=lambda f:json.loads((d/f).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
def ref(k,previous):
 raw=(d/f'arrival-events-{k}.csv').read_bytes()
 assert sha(raw)==previous['sha']
 lines=list(csv.reader(io.StringIO(raw.decode())))[1:]
 dead={tuple(r[i] for i in (0,3,4)) for r in lines if r[1]=='SET PIECE'}
 for r in lines:
  if r[1]!='PASS' or (r[0],r[3],r[4]) in dead:continue
  if any(t in r[2] for t in ('HEAD','GOAL KICK','CLEARANCE')):continue
  if not r[8] or not r[9] or r[8]==r[9]:continue
  dt=(int(r[6])-int(r[4]))/25
  if not 0<dt<=4:continue
  team=['Home','Away'].index(r[0]);direction=1-2*((k+team+int(r[3]))%2)
  x,y,u,v=[direction*(float(r[i])-.5)*scale for i,scale in enumerate((105,68,105,68),10)]
  assert all(map(math.isfinite,[x,y,u,v]))
  yield team,x,y,u,v,dt
def tape(b,seed,mode,hs):
 folder=d/'factor'/mode/seed
 if b==0 and mode in ('000','111'):
  folder=d/'full'/('joint' if mode=='000' else 'joint-swap')/seed
 raw=gzip.decompress((folder/'events.json.gz').read_bytes())
 assert sha(raw)==hs
 es=json.loads(raw)
 eligible=set();pts={};openplay=False
 for i,e in enumerate(es):
  if e['kind']=='control':continue
  if e['kind'] not in ('strike','touch'):openplay=False;continue
  if openplay:eligible.add(i)
  pts[e['player'],e['time']]=e['position'];openplay=True
 for a in account(es):
  if a['first']!='mate' or a['index'] not in eligible:continue
  start=es[a['index']]['position'];end=pts[a['first_actor'],a['first_time']]
  direction=(1-2*a['team'])*(1 if a['time']<2700 else -1)
  dt=a['first_time']-a['time'];assert 0<dt<=4+1e-9
  yield a['team'],direction*start['x'],direction*start['y'],direction*end['x'],direction*end['y'],dt
def table(rows,prev):
 out=[]
 for rounded in [0,1]:
  sides=[Counter(),Counter()];bins=defaultdict(Counter)
  for team,x,y,u,v,dt in rows:
   if rounded:
    x,y,u,v=[(round((p+w/2)/w,2)-.5)*w for p,w in zip([x,y,u,v],[105,68,105,68])]
   if not -17.5<=x<17.5:continue
   mid=sides[team];mid['mate']+=1
   if u<17.5:continue
   mid['entry']+=1;mid['entry'+str(int(x>=-17.5/3)+int(x>=17.5/3))]+=1
   length=math.hypot(x-u,y-v);speed=length/dt
   def mark(t):
    n=bins[t];n['n']+=1
    for delta,tag in [(-1,'minus'),(0,'deep'),(1,'plus')]:
     n[tag]+=int(x<17.5/3+delta)
   mark('all')
   for l in [16,20,30]:
    if length<=l:mark('upto'+str(l))
   if length>30:mark('over30')
   if 8<=length<=16 and 6<=speed<=14:mark('short')
  for i,s in enumerate(sides):
   pre=prev[i][rounded]
   for k in ('mate','entry','entry0','entry1','entry2'):assert pre[k]==s[k],(i,rounded,k,s,pre)
  assert sum(v['entry'] for v in sides)==bins['all']['n']
  assert sum(v['entry0']+v['entry1'] for v in sides)==bins['all']['deep']
  for t in ('all','upto16','upto20','upto30','over30','short'):
   q=bins[t];assert 0<=q['minus']<=q['deep']<=q['plus']<=q['n']
   for k in ('n','deep','minus','plus'):
    q[k]+=0
    assert bins['short'][k]<=bins['upto16'][k]<=bins['upto20'][k]<=bins['upto30'][k] and bins['upto30'][k]+bins['over30'][k]==bins['all'][k]
  out.append(dict(bins))
 return out
def pool(items):
 return [{t:{k:sum(z[r][t][k] for z in items) for k in bucket} for t,bucket in items[0][r].items()} for r in [0,1]]
def calc():
 p=get('territory-3.json');led=get('pitch-3.json')
 res={};proof={};source=set();n=0
 for k,v in enumerate(p['reference'],1):
  rows=list(ref(k,v))
  proof['Real'+str(k)]=table(rows,v['out'])
  res['Real'+str(k)]=proof['Real'+str(k)]
 for b,group in enumerate(p['groups']):
  src=get(['factor-report.json','values-result.json','values-confirm.json'][b])['raw'];subset=[]
  for seed,items in group['games'].items():
   for mode,v in items.items():
    digest=src[seed][mode]['event'];source.add(digest);n+=1
    rows=list(tape(b,seed,mode,digest));key=seed+'-'+mode
    subset.append(table(rows,v['out']));proof[key]=subset[-1]
    assert subset[-1][0]['all']['n']==len(led['batches'][b]['games'][seed][mode]['entries'])
  res[['Historical','Selection','Retest'][b]]=pool(subset)
 assert n==100
 res['SimAll']=pool([res[k] for k in ('Historical','Selection','Retest')])
 res['RefBoth']=pool([res['Real1'],res['Real2']])
 return dict(plan=sha((d/'entry-distance-plan.md').read_bytes()),records=n,distinctDigests=len(source),sets=res,perGame=proof)
if __name__=='__main__':
 result=calc();name='entry-distance.json'
 if '--save' in sys.argv:
  with (d/name).open('x') as w:json.dump(result,w,separators=(',',':'),sort_keys=True,allow_nan=False)
 else:assert get(name)==result
 print('Games',result['records'],'distinct',result['distinctDigests'])
 for p,r in result['sets'].items():
  for i,v in enumerate(r):print(p,i,' '.join(str(v[t]['deep'])+'/'+str(v[t]['n']) for t in ('all','short','upto16','upto20','upto30','over30')),v['all']['minus'],v['all']['plus'])
