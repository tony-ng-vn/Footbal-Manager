"""Classify midfield pass starts and first arrivals from verified event streams.
No simulation, player decisions or outcome fitting.
"""
import collections as co
import csv, gzip, hashlib, io, json, math, sys, statistics
from pathlib import Path
from retention import account
d=Path(__file__).resolve().parent
def get(v):return json.loads((d/v).read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def meter(x,discrete):
 if discrete: return (round((x+52.5)/105,2)-.5)*105
 return x
def block(sx,ex,c,discrete):
 x=meter(sx,discrete)
 ok=ex is not None
 end=meter(ex,discrete) if ok else None
 assert math.isfinite(x) and (not ok or math.isfinite(end))
 c['released']+=1
 if ok:c['arrived']+=1
 if ok and end>=17.5:c['final']+=1
 if not -17.5<=x<17.5:return
 ix=0 if x<(-17.5/3) else 1 if x<(17.5/3) else 2
 c['attempt']+=1;c['start'+str(ix)]+=1
 if not ok:return
 c['mate']+=1;c['met'+str(ix)]+=1
 if end>=17.5:
  c['entry']+=1;c['entry'+str(ix)]+=1
 if end-x>=5:c['gain']+=1
 if x-end>=5:c['back']+=1
class Packet:
 def __init__(self):self.data=[co.Counter(),co.Counter()]
 def record(self,x,y):
  for n,v in enumerate(self.data):block(x,y,v,bool(n))
 def result(self):
  keys='released arrived final attempt mate entry gain back start0 start1 start2 met0 met1 met2 entry0 entry1 entry2'.split()
  for x in self.data:
   assert x['released']>=x['attempt']>=x['mate']>=x['entry']>=0
   assert x['arrived']>=x['final']>=x['entry']
   for col,t in [('start','attempt'),('met','mate'),('entry','entry')]:
    assert sum(x[col+str(i)] for i in range(3))==x[t]
  return [{k:c[k] for k in keys} for c in self.data]
def archive(k):
 b=(d/f'arrival-events-{k}.csv').read_bytes()
 assert sha(b)==get(f'arrival-tracked{k}.json')['sha256']['events']
 lines=list(csv.reader(io.StringIO(b.decode())))[1:]
 keys={(r[0],r[3],r[4]) for r in lines if r[1]=='SET PIECE'}
 omit=co.Counter()
 out=[Packet(),Packet()]
 ends=co.defaultdict(list)
 for r in lines:
  side=['Home','Away'].index(r[0])
  assert r[3] in ('1','2')
  sign=1 if (k+side+int(r[3]))%2==0 else -1
  if r[1]=='SHOT':ends[r[0]+r[3]].append(sign*(float(r[10])-.5))
  if r[1]!='PASS':continue
  if (r[0],r[3],r[4]) in keys or any(t in r[2] for t in ('CLEARANCE','GOAL KICK','HEAD')):omit['deadOrTagged']+=1;continue
  if not r[9] or r[8]==r[9] or not r[8]:omit['unnamed']+=1;continue
  if not 0<int(r[6])-int(r[4])<=100:omit['outside']+=1;continue
  x,y=float(r[10]),float(r[12])
  if not all(map(math.isfinite,[x,y])):omit['invalid']+=1;continue
  out[side].record(sign*(x-.5)*105,sign*(y-.5)*105)
 assert len(ends)==4 and all(statistics.mean(a)>.1 for a in ends.values())
 a=[c.result() for c in out]
 assert sum(v[0]['released'] for v in a)+sum(omit.values())==sum(r[1]=='PASS' for r in lines)
 return dict(out=a,drops=omit,attackMeans={k:statistics.mean(v) for k,v in ends.items()},sha=sha(b))
def match(gid,seed,mode,records,ts):
 path=d/'factor'/mode/seed
 if not gid and mode in ('000','111'):path=d/'full'/('joint-swap' if mode=='111' else 'joint')/seed
 tape=gzip.decompress((path/'events.json.gz').read_bytes())
 assert sha(tape)==records['event']
 events=json.loads(tape);stats=records['metrics']
 starts=[e['time'] for e in events if e['kind']=='restart' and e['restart']=='kickoff' and e['time'] in (0,2700)]
 assert starts==[0,2700]
 assert stats['shoot']==[sum(sh[0]==i for sh in ts['shots']) for i in (0,1)]
 assert stats['mateIntoThird']==ts['third']
 byindex={r['index']:r for r in account(events)}
 out=[Packet(),Packet()];passes=[0,0]
 first=True
 points={(e['player'],e['time']):e['position']['x'] for e in events if e['kind'] in ('strike','touch')}
 for i,e in enumerate(events):
  if e['kind']=='control':continue
  if e['kind'] not in ('touch','strike'):first=True;continue
  if i in byindex:
   a=byindex[i];side=a['team'];passes[side]+=1
   if not first:
    sign=(1-2*side)*(1 if a['time']<2700 else -1)
    end=None
    if a['first']=='mate':
     actor,at=a['first_actor'],a['first_time']
     assert actor!=e['player'] and (at<2700)==(e['time']<2700) and at<=e['time']+4.00000001
     end=sign*points[actor,at]
    out[side].record(sign*e['position']['x'],end)
  first=False
 results=[x.result() for x in out]
 assert passes==stats['pass']==ts['passes']
 for k,n in [('released','openPass'),('arrived','openMate'),('final','mateIntoThird')]:
  assert [x[0][k] for x in results]==stats[n],(seed,mode,n)
 return dict(shots=stats['shoot'],out=results)
def counts(items,r=0):
 return {k:sum(v[r][k] for v in items) for k in items[0][r]}
def compare(a,b):return int(a>b)-int(a<b)
def rate(a,num,den):return a[num]/a[den] if a[den] else None
def sameBands(x,y,den='start'):
 keep=[str(i) for i in range(3) if min(x.get(den+str(i),0),y.get(den+str(i),0))>0]
 return [statistics.mean(a.get('entry'+t,0)/a[den+t] for t in keep) for a in (x,y)]+[len(keep)] if keep else [None,None,0]
def matched(games,left,right):
 out=co.Counter();ex=[]
 for s,r in games.items():
  l,r0=r[left],r[right]
  margin=lambda t:t['shots'][0]-t['shots'][1]
  led=margin(l)*margin(r0)<0
  out['pairs']+=1;out['flips']+=int(led)
  for a,mode in ((l,left),(r0,right)):
   winner=compare(*a['shots']);out['games']+=1
   if not winner:out['level']+=1;continue
   hi,lo=[v[0] for v in (a['out'] if winner==1 else a['out'][::-1])]
   eq=sameBands(hi,lo)
   out['count']+=int(hi.get('entry',0)>lo.get('entry',0))
   out['share']+=int(rate(hi,'entry','attempt')>rate(lo,'entry','attempt'))
   out['band']+=int(eq[0]>eq[1]);out['allBands']+=int(eq[2]==3)
   ex.append([s,mode,winner,hi['entry'],lo['entry'],hi['attempt'],lo['attempt'],*eq])
  if led:
   z=ex[-2:]
   out['countPairs']+=int(all(i[3]>i[4] for i in z))
   out['sharePairs']+=int(all(i[3]*i[6]>i[4]*i[5] for i in z))
   out['bandPairs']+=int(all(i[7]>i[8] for i in z))
 return dict(summary=out,events=ex)
def solve(tag):
 led=get('shot-ledger-'+str(tag)+'.json')
 ar=[archive(i) for i in [1,2]];out=[]
 for n,j in enumerate(led['batches']):
  run=get(['factor-report.json','values-result.json','values-confirm.json'][n])['raw']
  data={s:{m:match(n,s,m,run[s][m],j['games'][s][m]) for m in j['modes']} for s in j['seeds']}
  if not n:pairs=[(xy+'0',xy+'1') for xy in ('00','01','10','11')]
  elif n==1:pairs=[('000','001'),('110','111')]+[('000',m) for m in j['modes'] if len(m)>3]
  else:
   k=get('values-confirm.json')['choice']
   pairs=[('110','111'),('110','110'+k),('111'+k,'111')]
  paired={l+'-'+r:matched(data,l,r) for l,r in pairs}
  totals={m:[[counts([row[m]['out'][i] for row in data.values()],flag) for i in [0,1]] for flag in [0,1]] for m in j['modes']}
  out.append(dict(totals=totals,paired=paired,games=data))
 return dict(plan=sha((d/'territory-plan.md').read_bytes()),map=sha((d/('shot-ledger-'+str(tag)+'.json')).read_bytes()),reference=ar,groups=out)
if __name__=='__main__':
 tag=int(sys.argv[1])
 a=solve(tag);dst=d/f'territory-{tag}.json'
 if '--save' in sys.argv:
  with dst.open('x') as f:json.dump(a,f,sort_keys=True,separators=(',',':'),allow_nan=False)
 else:assert a==get(dst)
 for r in a['reference']:
  print('reference',[(x[0]['entry'],x[0]['mate']) for x in r['out']],r['drops'])
 for b in a['groups']:
  for m,z in b['totals'].items():
   print(m,[[x[k] for k in ('attempt','mate','entry','gain','back')] for x in z[0]])
  print([list(z['summary'].get(k,0) for k in ('pairs','flips','countPairs','sharePairs','bandPairs')) for z in b['paired'].values()])
