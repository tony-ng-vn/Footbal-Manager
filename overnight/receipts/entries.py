"""Keep the middle-third crossings in the same map as the shot locations."""
from pathlib import Path
from retention import account
import sys, json, gzip, hashlib
d=Path(__file__).resolve().parent
get=lambda f:json.loads((d/f).read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
def between(batch,seed,m,g,u):
 wd=d/'factor'/m/seed
 if batch==0 and m in ('000','111'):wd=d/'full'/('joint' if m=='000' else 'joint-swap')/seed
 raw=gzip.decompress((wd/'events.json.gz').read_bytes());summary=get(wd/'summary.json')
 assert sha(raw)==summary['eventHash'] and summary['score']==g['goals'] and summary['tick']==108000
 es=json.loads(raw)
 eligible={};pos={}
 live=False
 for i,e in enumerate(es):
  if e['kind']=='control':continue
  if e['kind'] not in ('strike','touch'):live=False;continue
  pos[e['player'],e['time']]=e['position']
  if live and e['kind']=='strike' and e['action']=='pass':eligible[i]=e
  live=True
 entries=[];checks=[[0,0,0] for i in (0,1)]
 for a in account(es):
  if a['index'] not in eligible:continue
  e=eligible[a['index']]
  sign=1 if a['time']<2700 else -1
  team=a['team']
  side=1-2*team
  start=sign*e['position']['x']
  if not -17.5<=start*side<17.5:continue
  checks[team][0]+=1
  if a['first']!='mate':continue
  at=a['first_time'];actor=a['first_actor']
  end=pos[actor,at]
  checks[team][1]+=1
  if side*sign*end['x']<17.5:continue
  checks[team][2]+=1
  def no(n):
   label,number=n.split('-');q=int(number)
   assert label==('home' if not team else 'away') and 1<=q<=11
   return q
  assert actor!=e['player'] and 0<at-e['time']<=4+1e-9
  entries.append([team,no(e['player']),no(actor),round(e['time'],5),round(start,4),round(e['position']['y']*sign,4),round(sign*end['x'],4),round(sign*end['y'],4),round(at,5)])
 assert checks==[[x[0][k] for k in ['attempt','mate','entry']] for x in u['out']]
 assert u['shots']==[sum(a[0]==t for a in g['shots']) for t in [0,1]]
 g.update(entries=entries,middle=[w[0] for w in checks],met=[w[1] for w in checks])
def merge(tag):
 src=f'shot-ledger-{tag}.json'
 led=get(src);table=get(f'territory-{tag}.json')
 assert sha((d/src).read_bytes())==table['map'] and sha((d/'territory-plan.md').read_bytes())==table['plan']
 nt=ne=ng=ns=0;none=[]
 for b,batch in enumerate(led['batches']):
  stats=table['groups'][b]
  for seed in batch['seeds']:
   for m in batch['modes']:
    g=batch['games'][seed][m]
    between(b,seed,m,g,stats['games'][seed][m])
    ne+=len(g['entries']);ns+=len(g['shots']);nt+=sum(g['middle']);ng+=1
    if not g['shots']:none.append([seed,m,len(g['entries']),g['passes'],g['goals']])
 metrics=[x[0] for game in table['reference'] for x in game['out']]
 led['reference']['entries']=[x['entry'] for x in metrics]
 led['reference']['met']=[x['mate'] for x in metrics]
 assert led['reference']['entries']==[22,31,40,28] and led['reference']['met']==[200,198,291,198]
 print('games, shots, midfield attempts, entries',ng,ns,nt,ne,'zero',none)
 return led
if __name__=='__main__':
 tag=int(sys.argv[1]);assert tag in [1,2,3]
 raw=(json.dumps(merge(tag),ensure_ascii=True,allow_nan=False,separators=(',',':'))+'\n').encode()
 dest=d/f'pitch-{tag}.json'
 if '--save' in sys.argv:
  with dest.open('xb') as fp:fp.write(raw)
 else:assert dest.read_bytes()==raw
 print(len(raw),sha(raw))
