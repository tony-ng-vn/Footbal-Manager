"""Check how the four-second first touch rule changes the length comparison."""
from collections import Counter
import csv,io,math,sys,hashlib,pathlib,gzip,json
from retention import account
d=pathlib.Path(__file__).resolve().parent
get=lambda f:json.loads((d/f).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
windows=(2,4,6,10,5400)
def actual(k):
 raw=(d/f'arrival-events-{k}.csv').read_bytes()
 assert sha(raw)==get('territory-3.json')['reference'][k-1]['sha']
 rs=list(csv.reader(io.StringIO(raw.decode())))[1:]
 dead={tuple(r[i] for i in (0,3,4)) for r in rs if r[1]=='SET PIECE'}
 for row in rs:
  if row[1]!='PASS' or (row[0],row[3],row[4]) in dead:continue
  if any(t in row[2] for t in ('HEAD','GOAL KICK','CLEARANCE')) or not row[8] or not row[9] or row[8]==row[9]:continue
  dt=(int(row[6])-int(row[4]))/25
  if dt<=0:continue
  sign=1-2*((k+['Home','Away'].index(row[0])+int(row[3]))%2)
  x,y,u,v=[sign*(float(row[i])-.5)*w for i,w in enumerate((105,68,105,68),10)]
  if not all(map(math.isfinite,[x,y,u,v])):continue
  yield (False,x,u,math.hypot(u-x,v-y),dt,'mate',row[4:10])
def simulation(b,seed,mode,hs):
 sub=d/'factor'/mode/seed
 if b==0 and mode in ('000','111'):
  sub=d/'full'/('joint' if mode=='000' else 'joint-swap')/seed
 raw=gzip.decompress((sub/'events.json.gz').read_bytes());assert hs==sha(raw)
 es=json.loads(raw);eligible=set();points={};prior=False
 for i,e in enumerate(es):
  if e['kind']=='control':continue
  if e['kind'] not in ('strike','touch'):prior=False;continue
  if prior:eligible.add(i)
  points[e['player'],e['time']]=e['position'];prior=True
 for a in account(es,horizon=5400):
  e=es[a['index']];dead=a['index'] not in eligible
  sign=(1-2*a['team'])*(1 if e['time']<2700 else -1);p=e['position']
  actor=a['first_actor'];when=a['first_time']
  start=sign*p['x'];key=a['first']
  info=[seed,mode,e['time'],e['player'],p,e.get('speed'),when,actor]
  if actor is None:
   assert key not in ('mate','opp','self')
   yield dead,start,None,None,None if when is None else when-a['time'],key,info
   continue
  q=points[actor,when];dt=when-e['time']
  assert 0<dt<=5400 and (when<2700)==(e['time']<2700)
  yield dead,start,sign*q['x'],math.hypot(p['x']-q['x'],p['y']-q['y']),dt,key,info+[q]
def score(rows,check):
 windowscores=[Counter() for _ in windows];samples={}
 for dead,x,u,length,t,kind,example in rows:
  midfield=-17.5<=x<17.5
  for limit,score in zip(windows,windowscores):
   act=kind if t!=None and t<=limit+1e-9 else 'censored'
   if midfield and not dead:
    score['middle']+=1
    tag=act if act in ('self','mate','opp','joint','contest') else 'censored'
    score[tag]+=1
   if act not in ('self','mate','opp'):continue
   long=length>30
   enter=midfield and u>=17.5
   origin='Restart' if dead else 'Middle' if midfield else 'Other'
   dest='Entry' if enter else 'Else'
   cell=act+origin+dest
   score[cell]+=1
   if not long:continue
   score[cell+'Long']+=1
   if limit==5400:
    sample=dict(distance=length,clock=t,releaseX=x,receiveX=u,case=example)
    if cell not in samples or samples[cell]['distance']<length:samples[cell]=sample
 for s in windowscores:assert s['middle']==sum(s[k] for k in ('self','mate','opp','joint','contest','censored'))
 for a,b in zip(windowscores,windowscores[1:]):
  for k in a:
   if k!='censored':assert b[k]>=a[k]
 s=windowscores[1]
 assert (s['mateMiddleEntry'],s['mateMiddleEntryLong'])==(check['all']['n'],check['over30']['n'])
 return dict(s=windowscores,samples=samples)
def add(results):
 sums=[]
 for i in range(len(windows)):
  together=Counter()
  for r in results:together.update(r['s'][i])
  sums.append(together)
 examples={}
 for r in results:
  for k,a in r['samples'].items():
   if k not in examples or a['distance']>examples[k]['distance']:examples[k]=a
 return dict(s=sums,samples=examples)
def assemble():
 z=get('entry-distance.json')['perGame'];te=get('territory-3.json')
 groups={};individual={};active=[]
 for i in [1,2]:
  key='Real'+str(i);groups[key]=score(actual(i),z[key][0])
 groups['RefBoth']=add(list(groups.values()))
 for b,g in enumerate(te['groups']):
  db=get(['factor-report.json','values-result.json','values-confirm.json'][b])['raw']
  selected=[]
  for seed,rows in g['games'].items():
   for mode,spec in rows.items():
    key=seed+'-'+mode
    scored=score(simulation(b,seed,mode,db[seed][mode]['event']),z[key][0])
    check=scored['s'][1]
    for k in ['middle','mate']:
     assert check[k]==sum(s[0]['attempt' if k=='middle' else k] for s in spec['out'])
    selected.append(scored);individual[key]=scored
  groups[['Historical','Selection','Retest'][b]]=add(selected);active+=selected
 assert len(active)==100;groups['SimAll']=add(active)
 return dict(groups=groups,games=individual,windows=list(windows),plan=sha((d/'entry-clock-plan.md').read_bytes()))
if __name__=='__main__':
 r=assemble();name='entry-clock.json'
 if '--save' in sys.argv:
  with (d/name).open('x') as f:json.dump(r,f,sort_keys=True,separators=(',',':'),allow_nan=False)
 else:assert get(name)==r
 for k,v in r['groups'].items():
  print(k,' '.join(str(s['mateMiddleEntryLong'])+'/'+str(s['mateMiddleEntry']) for s in v['s']))
 x=r['groups']['SimAll']
 print('All endpoints',sorted((k,n) for k,n in x['s'][-1].items() if k.endswith('Long')))
 print('Example',x['samples'].get('mateMiddleEntry'))
 print('Clocks', [[s[k] for k in ('middle','mate','opp','self','joint','contest','censored')] for s in x['s']])
