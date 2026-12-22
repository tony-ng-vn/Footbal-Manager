from spacecalc import *
import csv
def xy(row,i):
 return complex(105*float(row[i]),68*float(row[i+1]))
def game(k):
 source=read(f'arrival-tracked{k}.json')
 def rows(path,key):
  assert hashlib.sha256(path.read_bytes()).hexdigest()==source['sha256'][key]
  with path.open() as fp:yield from csv.reader(fp)
 e=list(rows(D/f'arrival-events-{k}.csv','events'))[1:]
 dead={(row[0],row[3],row[4]) for row in e if row[1]=='SET PIECE'}
 picks=[]
 for row in e:
  if row[1]!='PASS' or not row[9] or row[8]==row[9]:continue
  if (row[0],row[3],row[4]) in dead or any(w in row[2] for w in ['HEAD','GOAL KICK','CLEARANCE']):continue
  a,t=int(row[4]),int(row[6])
  if 20<=t-a<=112:picks.append((row,a,t))
 # Save only the desired positions, including the second team.
 needed={i for _,a,t in picks for i in range(a-10,t+1)}
 teams={};idx={}
 for label in ['Home','Away']:
  path=Path('/tmp/fmreview/real')/f'met_{k}_{label}.csv'
  it=rows(path,label)
  next(it);col=next(it);names=next(it)
  idx[label]={names[i].replace(' ',''):i for i,c in enumerate(col) if c}
  assert len(idx[label])==sum(bool(c) for c in col)
  assert all(name=='Player'+col[i] for name,i in idx[label].items())
  teams[label]={int(r[1]):r for r in it if r and int(r[1]) in needed}
 both=set(teams['Home']).intersection(teams['Away'])
 assert set(teams['Home'])==set(teams['Away'])
 # Treat the two files as parallel views only when clocks and ball agree.
 issues=Counter()
 for f in both:
  x,y=teams['Home'][f],teams['Away'][f]
  if x[:3]!=y[:3]:issues['clock']+=1
  if x[-2:]!=y[-2:]:issues['ball']+=1
 assert not issues,issues
 checks=Counter()
 data=[]
 for row,a,t in picks:
  team=row[0];opp='Away' if team=='Home' else 'Home'
  pos=teams[team];i=idx[team][row[9].replace(' ','')]
  rec=lambda j:xy(pos[j],i)
  ball=lambda j:xy(pos[j],-2)
  if abs(rec(t)-ball(t))>2:continue
  if not .5<=abs(ball(t-15)-ball(t-5))/.4<=35 or abs(rec(t-15)-rec(t-5))/.4>11:continue
  checks['eligible']+=1
  if any(j not in pos or pos[j][0]!=row[3] for j in (a-10,a,t-15,t-5,t)):continue
  pts=[rec(j) for j in (a-10,a,t-15,t-5)]
  b,c=xy(row,10),xy(row,12)
  d,f=ball(a),ball(t)
  if not all(good(x) for x in [b,c,d,f]+pts) or abs(pts[1]-pts[0])>11*.4 or min(abs(b-c),abs(d-f))<1e-5:continue
  ok=abs(b-d)<=2 and abs(c-f)<=2 and all(n in pos and pos[n][0]==row[3] and good(rec(n)) for n in range(a-10,t+1))
  def rivals(n):
   q=teams[opp][n]
   return {j:xy(q,j) for j in idx[opp].values()}
  z=describe(b,c,pts,rec(t),a/25,t/25,ok,(d,f),rec(a-1),rivals(a-10),rivals(a))
  data.append(z)
 assert checks['eligible']==source['counts']['main']['used']
 ok=report(data);result=analyze(data)['both'];stored=read(f'run-check-game{k}.json')['event']['both']
 assert all(result[i]==stored[i] for i in ('n','strain','lead','starts_with','ends_with'))
 out=dict(n=len(data),commonFrames=len(both),verified=dict(checks),rows=ok)
 if '--verify' in sys.argv:assert read(f'space-game{k}.json')==out
 else:saved(f'space-game{k}.json',out)
 print('game',k,'common',len(both),'kept',len(ok),'players',Counter(v['n'] for v in ok))
if __name__=='__main__':game(int(sys.argv[1]))
