from spacecalc import *
from retention import SEEDS
def rate(rows,key='strain',threshold=1):
 v=[a[key] for a in rows if a[key]!=None]
 return [sum(x<=-threshold for x in v),len(v)]
def table(rows):
 all11=[a for a in rows if a["n"]==11]
 r={'all':rows,'complete':all11}
 for a,b in [(0,2),(2,4),(4,8),(8,math.inf)]:r[f'from{a}']=[x for x in all11 if a<=x['d']<b]
 assert sum(len(r[f'from{a}']) for a in (0,2,4,8))==len(all11)
 for name,a in [('room',[x for x in all11 if x['d']>=4]),('tight',[x for x in all11 if x['d']<4])]:
  r[name]=a
  r[name+'-clear']=[x for x in a if x['lane'] is False]
  r[name+'-blocked']=[x for x in a if x['lane'] is True]
  r[name+'-closing']=[x for x in a if x['closing']!=None and x['closing']>=1]
  r[name+'-other']=[x for x in a if x['closing']!=None and x['closing']<1]
  r[name+'-already']=[x for x in a if x['inward']<=-1]
  r[name+'-new']=[x for x in a if x['inward']>-1]
 return {k:{'back':rate(a),'two':rate(a,threshold=2),'tracked':rate(a,'track'),'earlier':rate(a,'early'),
             'median':round(median(x['strain'] for x in a),4) if a else None} for k,a in r.items()}
def strat(rows):
 buckets=defaultdict(list)
 for x in rows:
  if x['n']!=11:continue
  group=(x['d']>=4, -1 if x['inward']< -1 else (1 if x['inward']>1 else 0), x['length']>=12, x['speed']>=10)
  buckets[group].append(x)
 return buckets
def match(sim,real):
 a,b=strat(sim),strat(real)
 which=sorted(k for k in a.keys()&b.keys() if min(len(a[k]),len(b[k]))>=3)
 n=sum(len(a[k]) for k in which)
 aa=[v for k in which for v in a[k]]
 bb=[v for k in which for v in b[k]]
 assert len(aa)==n
 h=rate(aa)[0]
 dest=sum(len(a[k])*rate(b[k])[0]/len(b[k]) for k in which)
 return dict(sim=rate(aa),real=rate(bb),standardizedReal=dest/n if n else None,
             gap=(h-dest)/n if n else None,cells=[dict(cell=list(k),a=rate(a[k]),b=rate(b[k])) for k in which])
def gather():
 observations={}
 for g in [1,2]:observations['game'+str(g)]=read(f'space-game{g}.json')['rows']
 observations['tracking']=observations['game1']+observations['game2']
 assert rate(observations['tracking'])==[155,499]
 comps={}
 for arm in ['base','flip','swap']:
  v=[]
  for seed in SEEDS:
   k=key(arm,seed)
   f=read('space-'+k+'.json')
   assert f['digest']==read(f'arrival-sim{k}.json')['audit']['match']['prefix']
   assert f['arm']==arm and f['seed']==seed
   observations[k]=f['rows'];v+=f['rows']
  observations[arm]=v
  sample=read(f'run-results-{arm}.json')['event']['both']
  assert rate(v)==[sample['strain']['behind'],sample['n']]
  comps[arm]=match(v,observations['tracking'])
 assert rate(observations['base'])==[101,128]
 data={k:table(v) for k,v in observations.items()}
 return dict(table=data,contrast=comps,order=list(SEEDS))
def display(d):
 for k in ['game1','game2','tracking','base','flip','swap']:
  t=d['table'][k]
  print(k,*(str(t[z]["back"][0])+'/'+str(t[z]["back"][1]) for z in ['all','from0','from2','from4','from8','room','room-clear','room-other','room-new']))
 for k,o in d['contrast'].items(): print(k,len(o['cells']),o['sim'],o['real'],round(o['standardizedReal'],4) if o['gap']!=None else None, round(o['gap'],4) if o['gap']!=None else None)
if __name__=='__main__':
 d=gather()
 if '--verify' in sys.argv:assert read('space-result.json')==d
 else:saved('space-result.json',d)
 display(d)
