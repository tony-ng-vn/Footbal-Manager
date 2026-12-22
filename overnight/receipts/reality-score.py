"""A descriptive reference for two historical seasons. Same-seed matches stay separate."""
from pathlib import Path
from collections import Counter
from statistics import median
from itertools import product
import csv,sys,runpy,hashlib,json,os
from retention import SEEDS
here=Path(__file__).resolve().parent
def read(f):return json.loads((here/f).read_text())
get_game=runpy.run_path(str(here/'cross-score.py'))['game']
def fields(row):
 return dict(home=row['HomeTeam'],away=row['AwayTeam'],shots=[row['HS'],row['AS']],score=[row['FTHG'],row['FTAG']],corners=[row['HC'],row['AC']],date=row['Date'])
def real(tag):
 src=read('real-'+tag+'.json')
 assert src['season']==tag and src['url'].endswith('/mmz4281/'+tag+'/E0.csv')
 rows=[fields(r) for r in src['values']]
 assert len({(r['home'],r['away']) for r in rows})==len(rows)==380
 teams={r['home'] for r in rows}|{r['away'] for r in rows}
 assert len(teams)==20 and all(sum(r['home']==t or r['away']==t for r in rows)==38 for t in teams)
 assert all(isinstance(n,int) and n>=0 for r in rows for k in ('shots','corners','score') for n in r[k])
 return rows
def sim(ver,seed,arm):
 events,header=get_game(ver,seed,arm)
 shot=[0,0];corn=[0,0];goals=[0,0]
 prev=None;last=None;goallog=[]
 for e in events:
  if e['kind']=='restart':
   prev=last=None
   if e.get('restart')=='corner':corn[e['team']]+=1
  if e['kind'] in ('strike','touch'):last=e
  if e['kind']=='strike':
   prev=e
   if e.get('action')=='shoot':shot[e['team']]+=1
  if e['kind']=='goal':
   goals[e['team']]+=1
   goallog.append(dict(time=e['time'],team=e['team'],last=last,prev=prev,tag=(prev or {}).get('action','none')))
 assert goals==header['score']
 assert shot==header['counts'].get('shoot',[0,0])
 assert corn==header['counts'].get('restart-corner',[0,0])
 return dict(seed=seed,shots=shot,corners=corn,score=goals,goals=goallog,hash=header['eventHash'])
def profile(rows):
 shots=[v['shots'] for v in rows]
 shares=[max(x)/sum(x) for x in shots if sum(x)]
 aggregate={k:sum(sum(r[k]) for r in rows) for k in ('shots','corners','score')}
 out=dict(games=len(rows),team_games=2*len(rows),total=aggregate,average={k:v/len(rows) for k,v in aggregate.items()},zeroGames=sum(min(x)==0 for x in shots),zeroTeams=sum(t==0 for x in shots for t in x),atMostOne=sum(min(x)<=1 for x in shots),bigShares=sum(sum(x)>0 and max(x)*10>=9*sum(x) for x in shots),noAttempts=len(shots)-len(shares),medianTotal=median(sum(x) for x in shots),medianLeadingShare=median(shares),minimum=min(min(x) for x in shots),maximum=max(max(x) for x in shots))
 if 'goals' in rows[0]:
  out['preceding']=dict(Counter(g['tag'] for r in rows for g in r['goals']))
  assert sum(out['preceding'].values())==out['total']['score']
 assert out['zeroGames']+out['noAttempts']==out['zeroTeams']
 return out
def compute():
 a,b=real('1920'),real('2223')
 head=[r for r in (a+b) if {r['home'],r['away']}=={'Liverpool','Man City'}]
 assert len(head)==4
 assert [(r['date'],r['shots']) for r in head[2:]]==[('16/10/2022',[13,16]),('01/04/2023',[17,4])]
 label={'2019-20':a,'2022-23':b,'combined':a+b,'Liverpool 2019-20':[r for r in a if 'Liverpool' in (r['home'],r['away'])],'Manchester City 2022-23':[r for r in b if 'Man City' in (r['home'],r['away'])]}
 raw={}
 for ver,arm in product(('original','joint'),('base','flip','swap')):
  key=ver+'-'+arm
  label[key]=raw[key]=[sim(ver,s,arm) for s in SEEDS]
  assert len(set(r['hash'] for r in raw[key]))==6
 return dict(profiles={k:profile(rows) for k,rows in label.items()},head=head,samples=raw)
if __name__=='__main__':
 dataset=compute()
 for k,v in dataset['profiles'].items():
  print(k,v['games'],v['zeroGames'],v['atMostOne'],v['bigShares'],v['noAttempts'],v['medianTotal'],round(v['medianLeadingShare'],4),v['total'],v.get('preceding',''))
 if '--save' in sys.argv:
  with (here/'reality.json').open('x') as f:json.dump(dataset,f,indent=2)
 else:assert read('reality.json')==dataset
