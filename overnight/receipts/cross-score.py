"""Compare the two instructions on identical squads, with and without reversing ends."""
from pathlib import Path
from statistics import median
from collections import Counter
from retention import SEEDS,Tape,account
import json,gzip,hashlib,sys,zipfile,math,os
p=Path(__file__).resolve().parent
def sha(a):return hashlib.sha256(a).hexdigest()
def read(a):return json.loads(a.read_bytes())
def pos(e):return complex(e['position']['x'],e['position']['y'])
def game(version,seed,arm):
 if version=='original':
  f=Tape()
  with zipfile.ZipFile(f.root) as z:summary=json.loads(z.read(f'runs/{seed}-{arm}-summary.json'))
  events=f.events(seed,arm)
 else:
  r=p/'full'/('joint'+('' if arm=='base' else '-'+arm))/str(seed)
  summary=read(r/'summary.json')
  spec=read(r/'manifest.json');passed=read(r/'passed.json')
  assert spec['manifest']==sha((p/('full-joint.json' if arm=='base' else 'full-slim.json')).read_bytes())
  assert spec['probe']==sha((p/'match-check.mjs').read_bytes())
  assert spec['wrapper']==sha((p/('match-check.py' if arm=='base' else 'cross-check.py')).read_bytes())
  b=gzip.decompress((r/'events.json.gz').read_bytes())
  assert sha(b)==summary['eventHash']==passed['event_sha256']
  assert sha((r/'changes.json').read_bytes())==summary['coachHash']
  assert read(r/'extra.json')['samples']==108001
  events=json.loads(b)
 assert summary['seed']==seed and summary['mode']==arm and len(events)==summary['events'] and summary['tick']==108000
 return events,summary
def compute(events,summary,arm):
 by=[Counter(),Counter()];profiles={};visits=[[],[]];shots=[]
 # Use the existing pass rule. A teammate touching an incoming ball does not imply successful control.
 meet={a['index']:a for a in account(events)}
 last=None;pending=True;second=False;seen=0
 def zone(e,team):
  attack=(-1 if arm=='flip' else 1)*(1-2*team)*(-1 if second else 1)
  return pos(e).real*attack
 byplayer={(e['time'],e['player']):e for e in events if e['kind'] in ('strike','touch')}
 for i,e in enumerate(events):
  team=e['team'];c=by[team]
  if e['kind']=='restart':
   pending=True;last=None
   if e['restart']=='kickoff' and e['time'] in (0,2700):
    second=e['time']==2700
    visits=[[],[]];seen+=1
   continue
  if e['kind']=='goal':c['goals']+=1;pending=True;last=None;continue
  if e['kind'] in ('offside','out'):pending=True;last=None;continue
  if e['kind']=='control':continue
  assert e['kind'] in ('strike','touch')
  tag=e['action'] if e['kind']=='strike' else 'passive'
  x=zone(e,team);box=x>=36 and abs(e['position']['y'])<=20.16
  c['all']+=1;c[tag]+=1
  ispass=tag=='pass';op=not pending
  if op:
   c['openContacts']+=1
   if x>=17.5:c['finalThird']+=1
   if box:c['box']+=1
   if x>=17.5 and e['kind']=='strike':c['finalThirdStrikes']+=1
   if box and e['kind']=='strike':c['boxStrikes']+=1
  if tag=='shoot':
   c['late' if second else 'early']+=1
   if box:c['boxShots']+=1
   if last and last['kind']=='strike' and last['team']!=team:
    c['shotAfterOppStrike']+=1
    if e['time']-last['time']<=.1:c['shotOpp100']+=1
   shots.append(dict(time=e['time'],id=e['player'],team=team,spot=e['position'],range=math.hypot(52.5-x,e['position']['y']),previous=last,speed=e['speed']))
  if last and e['time']-last['time']<=.1 and last['kind']=='strike':
   by[last['team']]['immediateOpp' if last['team']!=team else 'immediateOwn']+=1
  if ispass:
   a=meet[i]
   assert a['team']==team
   c['first:'+a['first']]+=1
   if a['first']=='mate':
    b=byplayer[(a['first_time'],a['first_actor'])]
    assert b['team']==team and b['player']!=e['player']
    end=zone(b,team)
    if op:
     c['openMate']+=1
     if end>=17.5:c['mateIntoThird']+=1
     if end>=36 and abs(b['position']['y'])<=20.16:c['mateIntoBox']+=1
     if x>=0:
      c['intoHalf']+=1
      if end>x:c['forward']+=1
      if end>=x+5:c['gain5']+=1
     if x>=17.5:
      c['thirdMate']+=1
      if end>=x+5:c['thirdGain5']+=1
     if a['next']=='mate':c['ownAction']+=1
   if op:c['openPass']+=1
  last=e;pending=False
 assert seen==2
 assert [c['goals'] for c in by]==summary['score']
 for key in ['pass','carry','shoot','control']:
  if key!='control':assert [c[key] for c in by]==summary['counts'].get(key,[0,0])
 assert sum(c['pass'] for c in by)==len(meet)
 for t,c in enumerate(by):
  key='intensity' if t==(0 if arm=='swap' else 1) else 'possession'
  profiles[key]=t
 return dict(score=summary['score'],hash=summary['eventHash'],bySide=by,profile=profiles,shots=shots)
def panel(version,arm):
 records={};allshots=[]
 agg=[Counter(),Counter()]
 for seed in SEEDS:
  s=game(version,seed,arm)
  r=records[str(seed)]=compute(*s,arm)
  allshots.extend(r['shots'])
  for j in range(2):agg[j].update(r['bySide'][j])
 display=lambda key:[c[key] for c in agg]
 print(version,arm,*[display(k) for k in ['shoot','goals','pass','thirdMate','thirdGain5','mateIntoBox','boxStrikes']])
 return dict(records=records,bySide=agg,profile=r['profile'])
def main():
 if '--check' in sys.argv:
  for v in ('original','joint'):panel(v,'base')
  return
 result={k:{mode:panel(k,mode) for mode in ('base','flip','swap')} for k in ('original','joint')}
 for k,b in result.items():
  for m,h in b.items():
   diffs=[r['bySide'][r['profile']['intensity']]['shoot']-r['bySide'][r['profile']['possession']]['shoot'] for r in h['records'].values()]
   print(k,m,'shot margins in plan coordinates',diffs)
 out=p/'crossover.json'
 if '--save' in sys.argv:
  with out.open('x') as fp:json.dump(result,fp,indent=1)
 else:assert result==read(out)
if __name__=='__main__':main()
