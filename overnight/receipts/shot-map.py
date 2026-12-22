"""Pack existing validated output into an offline shot map. Never run the match from here."""
from pathlib import Path
import os, math, hashlib, itertools, gzip, json, sys
d=Path(__file__).resolve().parent
p=d.parent
def read(f):return json.loads((d/f).read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def same(f,want):assert (d/f).read_bytes()==want
def spans(seed,mode,receipt):
 fold=d/'factor'/mode/seed
 if len(seed)<7 and mode in ('000','111'):
  fold=d/'full'/('joint-swap' if mode=='111' else 'joint')/seed
 b=gzip.decompress((fold/'events.json.gz').read_bytes())
 s=read(fold/'summary.json')
 assert s['mode']==(mode if 'factor' in fold.parts else ('base' if mode=='000' else 'swap'))
 assert s['seed']==int(seed) and sha(b)==s['eventHash']==receipt['event']
 assert sha((fold/'changes.json').read_bytes())==s['coachHash']==receipt['coach']
 assert s['tick']==108000 and s['finalHash']==receipt['final']
 events=json.loads(b);assert len(events)==s['events']
 a=receipt['metrics']
 for k in ('shoot','goals','pass','early','late'):
  assert len(a[k])==2 and all(isinstance(v,int) for v in a[k])
 assert s['score']==a['goals']
 goal=[0,0];contacts=[0,0];counts=[0,0];early=[0,0];late=[0,0]
 previous=None;at=0;starts=0
 attempts=[];other=[]
 for e in events:
  if e['kind']=='restart':
   previous=None
   if e['restart']=='kickoff' and e['time'] in (0,2700):
    starts+=1;at=1 if e['time']==2700 else 0
  if e['kind']=='strike':
   side=e['team']
   assert side in (0,1)
   previous=e
   if e['action']=='pass':contacts[side]+=1
   if e['action']!='shoot':continue
   assert starts in (1,2) and int(e['time']>=2700)==at
   n=int(e['player'].split('-')[-1]);assert 1<=n<=11
   assert e['player']==('away-' if side else 'home-')+str(n)
   x,y=[e['position'][k]*(1-2*at) for k in ('x','y')]
   assert abs(x)<=52.62 and abs(y)<=34.12 and math.isfinite(e['speed'])
   counts[side]+=1;(late if at else early)[side]+=1
   attempts.append([side,n,round(e['time'],5),round(x,4),round(y,4),round(e['speed'],3)])
  if e['kind']=='goal':
   team=e['team'];goal[team]+=1
   if not previous or previous['team']!=team or previous['action']!='shoot':
    other.append([team,round(e['time'],4),(previous or {}).get('player'),(previous or {}).get('action')])
 assert starts==2 and counts==a['shoot'] and contacts==a['pass'] and early==a['early'] and late==a['late'] and goal==a['goals']
 return dict(shots=attempts,other=other,goals=goal,passes=contacts,box=a['boxVisits'],third=a['mateIntoThird'])
def assemble(tag):
 base=read('factor-report.json');ref=read('reality.json')
 original=read('factor/000Z/83167/fixture.json')
 assert original['homeDirection']==1 and original['pitch']['length']==105 and original['pitch']['width']==68
 teams=[[z['name'] for z in sorted(t['roster'],key=lambda r:r['number'])] for t in original['teams']]
 params=[{k:v for k,v in t['plan'].items() if k!='roles'} for t in original['teams']]
 for mode in ('110','101','001'):
  f=read('factor/'+mode+'/2203/fixture.json')
  assert f['homeDirection']==1 and [t['roster'] for t in f['teams']]==[t['roster'] for t in original['teams']]
 assert set(base['raw'])==set(map(str,[83167,2201,2202,2203,2204,2205]))
 batch=[dict(title='Eight setups',entries=base,first='000')]
 if tag>=2:
  fresh=read('values-result.json')
  assert list(fresh['raw'])==[str(s) for s in range(9898100,9898104)]
  batch.append(dict(title='One setting',entries=fresh,first='000'))
 if tag>=3:
  extra=read('values-confirm.json')
  assert extra['choice']==fresh['choice'] and list(extra['raw'])==[str(s) for s in range(9898104,9898108)]
  batch.append(dict(title='Retest',entries=extra,first='110'))
 out=[];stats=[]
 for k,group in enumerate(batch):
  raw=group['entries']['raw'];modes=list(next(iter(raw.values())))
  if k==0:assert modes==[''.join(x) for x in itertools.product('01',repeat=3)]
  elif k==1:assert set(modes)=={'000','001','110','111','000W','000L','000P','000D','000S'}
  else:assert set(modes)=={'110','111','110'+extra['choice'],'111'+extra['choice']}
  assert all(set(x)==set(modes) for x in raw.values())
  packed={seed:{m:spans(seed,m,data[m]) for m in modes} for seed,data in raw.items()}
  if k==0:
   for m in modes:
    t=base['total'][m]
    assert [sum(int(sh[0]==i) for games in packed.values() for sh in games[m]['shots']) for i in (0,1)]==t['shoot']
    assert [sum(x[m]['goals'][i] for x in packed.values()) for i in (0,1)]==t['goals']
   assert any(e[2:] == ['home-1','carry'] for e in packed['2203']['000']['other'])
  stats.append([len(packed)*len(modes),sum(len(x['shots']) for games in packed.values() for x in games.values()),sum(len(x['other']) for games in packed.values() for x in games.values())])
  out.append(dict(title=group['title'],default=group['first'],seeds=list(raw),modes=modes,games=packed))
 assert stats[0][:2]==[48,576]
 samples=ref['profiles']['combined']
 assert samples['games']==760 and samples['zeroGames']==0 and samples['bigShares']==12
 return dict(rosters=teams,parameters=params,batches=out,reference={k:samples[k] for k in ['games','bigShares','medianLeadingShare','medianTotal','zeroGames']}),stats
if __name__=='__main__':
 tag=int(sys.argv[1]);assert tag in [1,2,3]
 data,stats=assemble(tag)
 raw=(json.dumps(data,separators=(',',':'),allow_nan=False,ensure_ascii=True)+'\n').encode()
 print(tag,stats,len(raw),sha(raw))
 dest=d/('shot-ledger-'+str(tag)+'.json')
 if '--save' in sys.argv:
  with dest.open('xb') as h:h.write(raw)
 else:assert dest.read_bytes()==raw
