# Critic C. Running, turning, fatigue and boot contact

I audited the supplied fa0d8af archive of review/physical-player and the matching 11v11 evidence.
I would keep this as a ground-game prototype and reject a claim that it reproduces full-match human athletic performance.
The strongest discrepancy is how often off-ball players brake and reverse.
The most direct missing capabilities are true sprints, fatigue, and high-power strikes.

## 1. Players reverse repeatedly even away from contests

I compared one-second player displacements at the same spatial scale in the supplied [Metrica Sports Games 1 and 2](https://github.com/metrica-sports/sample-data) and the supplied base runs 2201, 2202, 2203 and 83167.
One observation is a pair of consecutive one-second displacement vectors for one outfield player.
I counted the angle between vectors, excluding missing positions, half changes, gaps, speeds above 10 m/s and the first player in each team's tracking order as the goalkeeper.
The Metrica files supply 25 Hz positions and a 105 by 68 m pitch.
The simulation paths already sample non-restart frames once per second.
To reduce stoppage bias in both sources, the ball had to be on the pitch at all three samples and move more than one metre over each second.
This is a motion filter, not an official ball-in-play clock.

| Sample | Turns at least 60 degrees with both speeds at least 3 m/s | Same turn with both speeds 3 to under 5 m/s, away from play |
| --- | ---: | ---: |
| Metrica 1 | 59 / 13,858 | 19 / 6,653 |
| Metrica 2 | 67 / 12,399 | 21 / 6,104 |
| 2201 | 1,931 / 12,146 | 529 / 1,785 |
| 2202 | 1,853 / 12,058 | 507 / 1,816 |
| 2203 | 1,848 / 12,046 | 475 / 1,725 |
| 83167 | 1,831 / 11,797 | 485 / 1,692 |

The second column of results also requires more than 5 m to the ball and at least 3 m to every other tracked outfield player at all three samples.
The pooled rates there are 28.44% in the simulation and 0.31% in Metrica.
Swapping the tactical plans in 2201 and 83167 still produced 492 / 1,718 and 515 / 1,841.
These overlapping windows measure path changes and include stops.
They cannot measure instantaneous acceleration, body yaw or knee forces.
The matches are unmatched for opponents and tracking filters, and the ratios are descriptive.
The difference survives both a speed restriction and a proximity restriction.

### A replayable example and a cause

Watch the lower left blue full-back home-2 in seed 83167 at 9, 10 and 11 seconds in frames/open/060.jpg, 070.jpg and 080.jpg.
His two displacements measure 3.385 m and 4.256 m with a 171.46 degree turn between them.
His actual frame speeds are 5.86, 0.70 and 6.00 m/s.
He brakes to 0.247 m/s at tick 198.
During the same support action his target moves from (-8.14, 20.72) at tick 184 to (-14.87, 17.35) at 192.
He first switches to cover at 208.
The original player stays at least 3.217 m from others and 17.363 m from the ball in the 20 Hz samples over ticks 184 through 220.
Replaying just this runner's motor and recorded commands from 184 reproduced all 37 sampled positions exactly.
Holding only the target fixed at its tick 184 value through 207 while preserving the recorded facing commands changed his x velocity at 208 from -3.58 to +0.10 m/s and separated the positions by 4.42 m at 220.
This delays the reversal in this example.
It does not establish how often each policy branch contributes.

Trace src/eleven/decisions.ts:262-284,427-443,490-545 for changing possession confidence, support offers and the target, then src/small-match/movement.ts:31-46 for plant-limited steering.
The motor chooses the largest allowed approach speed for the target distance and forward alignment.
The intent in src/small-match/model.ts:37-45 provides no requested pace.
The live facing calculation already reduces yaw rate at speed in src/eleven/decisions.ts:315-319.
An isolated late command to turn 45, 90 or 180 degrees after 15 m dropped speed minima to 5.51, 4.12 and approximately zero m/s.
The 90 degree run also missed the outgoing gate centre by 3.22 m.
[An 18-player soccer field study](https://pubmed.ncbi.nlm.nih.gov/42807273/) found progressively greater speed costs for planned 45, 90 and 180 degree cuts, with entry speed already lower for the sharper turns.
My reactive test checks the direction of that cost only.
The late cue and wide misses preclude comparing completion times directly.
Test a player's ability to hold a useful lane through transient evidence and still turn decisively on a real turnover before tightening all turn limits.

## 2. Every outfielder hits the same ceiling and nobody sprints by the reference definition

All 80 outfield appearances reached 6 m/s within 0.001 m/s in the supplied four 20 Hz summaries.
The cap is 21.6 km/h in src/small-match/model.ts:17-19 and src/small-match/movement.ts:22-46.
The reference roster varies perception and lead in src/eleven/match.ts:25-44.
The shared arrival estimate also reads these limits in src/small-match/perception/reach.ts:17-30.
In the identical motion-filtered pairs above, dropping the player-speed floor and counting two consecutive seconds each above 25 km/h gives zero simulation pairs versus 282 and 165 in the real games.
The [SkillCorner A-League data](https://github.com/SkillCorner/opendata) contain 133 player-season rows with count_match at least 10.
They have median PSV99 28.36 km/h and median reported sprint distance 149.36 m.
The [provider glossary](https://skillcorner.crunch.help/en/glossaries/physical-data-glossary) defines men's sprinting above 25 km/h.
PSV99 and overlapping two-second pairs are different measures that both reveal missing speed capacity.

The simulation also expends too much time at moderate-to-fast speeds.
One-second displacements of at least 4 m occupy 20.08% to 20.44% of active samples versus 12.07% and 14.38%.
Mean outfield 20 Hz path distance per scheduled minute is 157.6 to 160.1 m, counting only consecutive non-restart frames, versus a median of 114.45 m/min in those 133 rows.
The latter comparison includes different stoppage shares and measurement methods.
Using the common active one-second filter narrows the mean comparison to 149.1 to 150.3 versus 139.6 and 146.4 m/min.
The data therefore support a distorted distribution and excessive reversals more strongly than a specific excess in physiological load.
Do not raise every player's cruising pace to match a peak value.
Check pace selection, achievable speed, acceleration and arrival prediction together on a supporting run and a recovery chase.

## 3. Previous exertion cannot reduce capacity

The motor's persistent gait in src/small-match/movement.ts:18-20,108-143 records phase, plant and swing preparation.
The match creates a motor for each half in src/eleven/match.ts:106-121 and src/small-match/engine.ts:105.
There is no cumulative exertion or recovery variable governing speed, acceleration or swing.
I compared five 30 m sprints with 25 seconds of rest at a standardized starting pose, preserving the motor and gait throughout each condition.
Mean time was 5.347 s fresh and 5.342 s after 600 s of hard shuttles covering 3,345.5 m.
The difference is smaller than one 120 Hz step.
[Krustrup and colleagues](https://pubmed.ncbi.nlm.nih.gov/16775559/) measured 2.8% longer mean sprint times after matches in the 11-player end-of-half subgroup of a Danish fourth-division study.
They also observed temporary losses after intense periods.
The artificial shuttle load differs from a match, so that percentage is no tuning target.
A useful future check would compare the same chase after rest, after repeated efforts and after partial recovery, holding perception and tactical requests fixed.

## 4. Foot speed and geometry separate at impact

The single boot is 0.4 m forward in src/possession.ts:37 and src/small-match/movement.ts:113-128.
The motor changes a swing scalar without moving the boot forward through the swing.
The contact sweep uses the boot chord for intersection and the powered scalar for a qualifying strike in src/small-match/rules/contact.ts:59-67,118-121,152-172.
In an isolated, fully prepared stationary pose with zero boot travel, placing a stationary ball 0.01 mm inside contact yielded a 16.894 m/s strike, while 0.01 mm outside produced no hit.
The boundary itself is expected.
The limitation is that preparation cannot sweep through the gap, even though the impulse assumes a 12 m/s foot.
This is a constructed solver test, not an observed match failure.
The pass at 2,627.324 s by away-10, seed 83167, registered 14.20 m/s between frames/pass/013.jpg and 014.jpg.
Those 50 ms spaced views cannot resolve the roughly 9 ms impact measured in [high-speed video of 11 kickers](https://pubmed.ncbi.nlm.nih.gov/19276844/).

The player requests swing 12 for shots in src/small-match/player.ts:270-275.
The square impact calculation in src/physics/strike.ts:3-9,50-67 gives 16.894 / 12 = 1.408 for stationary ball to foot speed.
[Five highly skilled players](https://pubmed.ncbi.nlm.nih.gov/16608767/) produced preferred and other-leg ball speeds of 32.1 and 27.1 m/s with foot speeds 22.7 and 19.6 m/s.
The corresponding ratios of group means are 1.41 and 1.38.
A separate [77-student radar study](https://pubmed.ncbi.nlm.nih.gov/16823350/) found mean maximal standing and instep kicks of 19.8 and 26.7 m/s.
The transfer ratio looks plausible for the square case.
The achievable striking speed and absence of separate kicking-leg mechanics limit the strongest efforts.
Across 41 shoot strikes from the four runs, the median was 16.55 and maximum 17.19 m/s.
Incoming ball motion can exceed the stationary-ball result.
Laboratory maximal effort does not describe every match shot.
Test actual boot sweep and achievable foot speed against stationary and rolling balls before changing restitution or adding shot-specific boosts.

## Reproduction

I read coordination at 38e33b92d94c68ce96c3c90715a6892daf056bcf and found no order addressed to this independent critique.
I used the supplied archive and sibling data without changing the workspace or rerunning full matches.
The command history below is chronological within each tool category.
The source directory is the working directory for each shell call.
The generated C-data.py, C-sens.py, C-probe.mjs and C-cause.mjs remain beside this note for short reruns.
The first versions of two diagnostic scripts were corrected as recorded below.
The turn example uses outfield index zero after removing the keeper.
The last diagnostic in the probe sets target distance to respect the braking envelope.

### Shell calls

#### 1

```sh
```

#### 2

```sh
cat .agents/skills/football-research/SKILL.md; wc -l docs/{HANDOFF,ROADMAP}.md research/experiments/README.md; head -65 docs/{HANDOFF,ROADMAP}.md; head -45 research/experiments/README.md; gh api 'repos/tony-ng-vn/Footbal-Manager/contents?ref=coordination' --jq '.[].name'
```

#### 3

```sh
sed -n '66,$p' docs/HANDOFF.md; sed -n '66,$p' docs/ROADMAP.md; sed -n '46,$p' research/experiments/README.md; sha=$(gh api repos/tony-ng-vn/Footbal-Manager/branches/coordination --jq '.commit.sha'); echo "$sha"; gh api "repos/tony-ng-vn/Footbal-Manager/git/trees/$sha?recursive=1" --jq '.tree[].path | select(startswith("orders/"))' | tail -20; cat ../sample.mjs; ls -lh ../runs ../frames; rg --files src | grep -E 'motion|body/|motor|player|fatigue|contact|physical|gait|boot'
```

#### 4

```sh
node -v; gh api 'repos/tony-ng-vn/Footbal-Manager/git/trees/38e33b92d94c68ce96c3c90715a6892daf056bcf?recursive=1' --jq '.tree[].path | select(startswith("orders/"))'; head -2 /tmp/fmreview/real/*physical*; head -5 /tmp/fmreview/real/met_1_Home.csv; head -c 1200 ../runs/2201-base-events.json; nl -ba src/small-match/movement.ts; cat src/small-match/rules/contact.ts; rg -n -i 'fatigue|stamina|exhaust|endurance|tire[d]?\b|energy|strain' src/{small-match,eleven,physics}
```

#### 5

```sh
nl -ba src/small-match/movement.ts | sed -n '108,$p'; nl -ba src/small-match/model.ts | head -145; nl -ba src/eleven/match.ts | head -155; nl -ba src/small-match/rules/contact.ts | sed -n '1,36p;115,175p'; rg -n 'swingLimit|running\.|swing:|shoot' src/small-match/player.ts; head -c 430 ../runs/2201-base-paths.json; for f in /tmp/fmreview/real/met_*.csv; do head -4 "$f" | tail -2; done; rg -n 'git |git\b|coordination|physics' tools/coordinate.ts | head -30
```

#### 6

```sh
nl -ba src/physics/strike.ts | head -115; nl -ba src/small-match/ankle.ts | head -97; nl -ba src/small-match/perception/reach.ts | head -95; rg -n 'OFFSET|DT|RADIUS' src/{possession,physics/types}.ts; nl -ba src/eleven/formation.ts | head -95; ls ../runs; ../env/bin/python - <<'PY'
import csv,collections,json
r=list(csv.DictReader(open('/tmp/fmreview/real/agg_aus1league_physicalaggregates_20242025.csv')))
print(len(r),collections.Counter(x['position_group'] for x in r))
for s in [2201,83167]:
 d=json.load(open(f'../runs/{s}-base-summary.json'))
 for k in ['zone','top','dist','live','maxZ','counts']:print(k,d[k])
PY
gh api -H 'Accept: application/vnd.github.raw+json' repos/tony-ng-vn/Footbal-Manager/tarball/38e33b92d94c68ce96c3c90715a6892daf056bcf | tar xOf - '*/orders/*.json' | grep -Ei 'critic|sports|biomechanics|review/physical-player|broadcast|"all"' | head -20
```

#### 7

```sh
nl -ba src/small-match/rules/contact.ts | sed -n '49,78p'; nl -ba src/small-match/engine.ts | grep -E 'motor|stepBall|recover|yieldToBall|clearPosts'; head -50 src/physics/types.ts; rg -n 'keeper' src/eleven/coaching.ts; cat ../capture.mjs; ls ../frames/open/ | head -8; gh api -H 'Accept: application/vnd.github.raw+json' repos/tony-ng-vn/Footbal-Manager/tarball/38e33b92d94c68ce96c3c90715a6892daf056bcf | tar xOf - '*/orders/*.json' | grep -Ei 'critic|biomechanic|physical-player|"all"|"physics"' | head -25
```

#### 8

```sh
cat > ../C-data.py <<'PY'
import csv,glob,json
import numpy as np
real='/tmp/fmreview/real/'
def q(x):return np.round(np.nanpercentile(x,[0,25,50,75,100]),3)
skill=list(csv.DictReader(open(glob.glob(real+'*physical*')[0])))
for min_n in [1,10]:
 rows=[r for r in skill if int(r['count_match'])>=min_n]
 print('Sk',min_n,len(rows))
 for k in ['psv99','total_metersperminute_full_all','sprint_distance_full_all','total_distance_full_all','total_metersperminute_full_tip','total_metersperminute_full_otip','timetohsr_top3']:
  vals=[float(r[k]) for r in rows if r[k]]
  print(k,len(vals),q(vals))
def mag(x):return np.linalg.norm(x,axis=-1)
def measure(tag,t,half,p,b):
 v=np.diff(p,axis=0)
 speed=mag(v)
 ok=(np.abs(np.diff(t)-1)<1e-5)&(np.diff(half)==0)
 active=(mag(np.diff(b,axis=0))>1)&(np.abs(b[:-1])<=[52.5,34]).all(axis=-1)&(np.abs(b[1:])<=[52.5,34]).all(axis=-1)
 for i,valid in enumerate([ok,ok&active]):
  a=valid[:,None]&(speed<=10)
  s=speed[a]
  pair=a[1:]&a[:-1]
  sprint=(speed>25/3.6)
  turn=np.degrees(np.arccos(np.clip((v[1:]*v[:-1]).sum(axis=-1)/np.maximum(speed[1:]*speed[:-1],1e-9),-1,1)))
  fast=pair&(speed[1:]>=3)&(speed[:-1]>=3)
  dv=mag(v[1:]-v[:-1])
  print(tag,i,'n',len(s),'m/min',round(60*s.mean(),2),'speed pct',np.round(np.percentile(s,[50,90,99,99.9]),2),'n2s sprint',np.sum(pair&sprint[1:]&sprint[:-1]),'pairs',pair.sum(),'tail% >=4',round(100*np.mean(s>=4),2),'turns>=60',np.sum(fast&(turn>=60)),fast.sum(),'turn p90',round(np.percentile(turn[fast],90),2),'dv p95',round(np.percentile(dv[pair],95),2),'dv >4%',round(100*np.mean(dv[pair]>4),2))
for game in [1,2]:
 both=[]
 for side in ['Home','Away']:
  d=np.loadtxt(real+f'met_{game}_{side}.csv',delimiter=',',skiprows=3)[::25]
  both.append(d[:,5:-2].reshape(len(d),-1,2)*[105,68])
 measure('M'+str(game),d[:,2],d[:,0],np.concatenate(both,axis=1),d[:,-2:]*[105,68]-[52.5,34])
for game in [2201,2202,2203,83167]:
 load=lambda k:json.load(open(f'../runs/{game}-base-{k}.json'))
 d=np.array(load('paths'))
 keep=[j for j in range(22) if j%11]
 measure('S'+str(game),d[:,0],d[:,0]>=2700,d[:,3:].reshape(len(d),22,2)[:,keep],d[:,1:3])
 info=load('summary')
 dist=np.array(info['dist'])[keep]
 shots=[e['speed'] for e in load('events') if e['kind']=='strike' and e['action']=='shoot']
 print('20 Hz',game,info['live']/1200,q(dist),dist.mean()/90,dist.mean()*1200/info['live'],min(np.array(info['top'])[keep]),'shots',len(shots),q(shots))
PY
../env/bin/python ../C-data.py
```

#### 9

```sh
../env/bin/python - <<'PY'
import json,numpy as np
M=np.array(json.load(open('../runs/83167-base-paths.json')))
for i in range(1,13):
 t=M[i,0]
 if M[i+1,0]-M[i-1,0]!=2:continue
 p=M[i-1:i+2,3:].reshape(3,22,2)
 a,b=np.diff(p,axis=0)
 amag=np.linalg.norm(a,axis=1)
 bmag=np.linalg.norm(b,axis=1)
 turn=np.degrees(np.arccos(np.clip((a*b).sum(axis=1)/(amag*bmag),-1,1)))
 for j in np.where((turn>70)&(amag>=3)&(bmag>=3))[0]:print(t,j,np.round(p[:,j,:],2),round(turn[j],1), np.linalg.norm(p[:,j,:]-M[i-1:i+2,1:3],axis=1))
print([e for e in json.load(open('../runs/83167-base-events.json')) if 2626<e['time']<2628])
PY
nl -ba src/eleven/coaching.ts | sed -n '34,71p'; rg -n 'running|support|target:|facing' src/eleven/decisions.ts | head -55; rg -n 'function .*run|running|turn|travel' src/small-match/team.ts | head -45
```

#### 10

```sh
cat > ../C-sens.py <<'PY'
import csv,glob,json
import numpy as np
real='/tmp/fmreview/real/'
def q(x):return np.round(np.nanpercentile(x,[0,25,50,75,100]),3)
def mag(x):return np.linalg.norm(x,axis=-1)
def measure(tag,t,half,p,b):
 v=np.diff(p,axis=0)
 speed=mag(v)
 ok=(np.abs(np.diff(t)-1)<1e-5)&(np.diff(half)==0)
 active=(mag(np.diff(b,axis=0))>1)&(np.abs(b[:-1])<=[52.5,34]).all(axis=-1)&(np.abs(b[1:])<=[52.5,34]).all(axis=-1)
 a=(ok&active)[:,None]&(speed>=3)&(speed<5)
 steady=a[1:]&a[:-1]
 turn=np.degrees(np.arccos(np.clip((v[1:]*v[:-1]).sum(axis=-1)/np.maximum(speed[1:]*speed[:-1],1e-9),-1,1)))
 dist=mag(p[:,:,None,:]-p[:,None,:,:])
 clear=(~((dist<3)&~np.eye(p.shape[1],dtype=bool)).any(axis=2))&(mag(p-b[:,None,:])>5)
 isolated=steady&clear[1:-1]&clear[:-2]&clear[2:]
 for mask in [steady,isolated]:
  print(tag,mask.sum(),np.sum(mask&(turn>=60)),np.sum(mask&(turn>=90)),np.sum(mask&(turn>=135)), np.round(np.percentile(turn[mask],[50,90,99]),2))
 if tag=='S83167':
  k=1
  i=np.where(t==10)[0][0]-1
  print('example',isolated[i,k],speed[i:i+2,k],turn[i,k])
for game in [1,2]:
 both=[]
 for side in ['Home','Away']:
  d=np.loadtxt(real+f'met_{game}_{side}.csv',delimiter=',',skiprows=3)[::25]
  both.append(d[:,5:-2].reshape(len(d),-1,2)*[105,68])
 measure('M'+str(game),d[:,2],d[:,0],np.concatenate(both,axis=1),d[:,-2:]*[105,68]-[52.5,34])
for game in [2201,2202,2203,83167]:
 load=lambda k:json.load(open(f'../runs/{game}-base-{k}.json'))
 d=np.array(load('paths'))
 keep=[j for j in range(22) if j%11]
 measure('S'+str(game),d[:,0],d[:,0]>=2700,d[:,3:].reshape(len(d),22,2)[:,keep],d[:,1:3])

PY
../env/bin/python ../C-sens.py
nl -ba src/eleven/decisions.ts | sed -n '401,455p;493,545p'; nl -ba src/small-match/engine.ts | sed -n '105,165p'
```

#### 11

```sh
sed -i '' 's/^  k=1$/  k=0/' ../C-sens.py; ../env/bin/python ../C-sens.py | tail -3; node --input-type=module <<'JS'
import {match, reference} from './src/eleven/match.ts'
let previous=''
for (let {frame:{tick,players,ball,intents}} of match(reference(83167),{seconds:11.2})){
 if (tick<169) continue
 let p=players[1],i=intents[1],min=Math.min(...players.filter(q=>q.id!==p.id).map(q=>Math.hypot(q.x-p.x,q.y-p.y)))
 if (tick%4===0||previous!==i.reason) console.log(tick,p.id, ...[p.x,p.y,p.vx,p.vy,p.facing,p.speed,i.target.x,i.target.y,Math.hypot(ball.x-p.x,ball.y-p.y),min].map(x=>x.toFixed(2)),i.action,i.reason)
 previous=i.reason
}
JS
```

#### 12

```sh
cat > ../C-probe.mjs <<'JS'
import {motor} from './source/src/small-match/movement.ts'
import {stepBall} from './source/src/small-match/rules/contact.ts'
import {contactDistance} from './source/src/small-match/model.ts'
import {OFFSET} from './source/src/possession.ts'
import {DT} from './source/src/physics/types.ts'
const runner=()=>({id:'a',team:0,x:0,y:0,vx:0,vy:0,facing:0})
const zero=()=>({x:0,y:0,z:0})
const command=(x=1000,y=0,facing=0,swing=0)=>({action:'chase',target:{x,y},facing,swing,reason:'probe'})
for (let angle of [0,45,90,180]) {
 let m=motor(),p=runner(),a=angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a)
 let at={},min=Infinity
 for(let j=1;j<=10/DT;j++){
  let turned=!!at[15]
  let t=turned?command(15+100*ux,100*uy,a):command()
  m([p],[t])
  for(let x of [10,13,15,20]) if(!at[x] && (x<20?p.x>=x:turned&&(p.x-15)*ux+p.y*uy>=5))at[x]=j*DT
  if(turned) min=Math.min(p.speed,min)
  if(at[20])break
 }
 console.log('cut',angle,at,'late 10 m mean',10/(at[20]-at[10]),'minimum speed',min,'lateral miss at gate',-(p.x-15)*uy+p.y*ux)
}
for(let duration of [0,600]){
 let legs=new Map(),m=motor(legs),p=runner(),dir=1,d=0
 for(let j=0;j<duration/DT;j++){
  if(dir*p.x>=25)dir*=-1
  m([p],[command(dir*100,0,dir>0?0:Math.PI)])
  d+=p.speed*DT
 }
 let times=[]
 for(let n=0;n<5;n++){
  Object.assign(p,runner())
  for(let j=1;j<10/DT;j++){
   m([p],[command()])
   if(p.x>=30){times.push(j*DT);break}
  }
  for(let j=0;j<25/DT;j++)m([p],[command(p.x)])
 }
 console.log('load',duration,d,times,'mean',times.reduce((a,b)=>a+b,0)/times.length,legs.get('a'))
}
for(let delta of [-.00001,.00001]){
 let p=runner(),m=motor(),i=command(0,0,0,12),start=m([p],[i])
 for(let j=0;j<30;j++)start=m([p],[i])
 let end=m([p],[i])
 let ball={position:{x:OFFSET+contactDistance+delta,y:0,z:0},velocity:zero(),spin:zero()}
 let r=stepBall(ball,[p],[i],{start,end,spent:new Set()},0)
 console.log('gap',delta,'swing',end[0].swing,'sweep',(end[0].x-start[0].x)/DT,'speed',r.contacts[0]?.speed,r.contacts[0]?.kind)
}
for(let speed of [0,1,3,5,6]){
 let p=runner(),m=motor(),i=command(0,0,0,12),speeds=[],supported=0,v=0
 for(let j=0;j<5/DT;j++){
  i.target.x=p.x+speed*.25
  let [b]=m([p],[i])
  if(j>=2/DT) {speeds.push(b.swing);v+=p.speed;if(b.plant)supported++}
 }
 console.log('command',speed,'mean speed',v/speeds.length,'swing max',Math.max(...speeds),'mean',speeds.reduce((x,y)=>x+y)/speeds.length,'supported',supported/speeds.length)
}
JS
node ../C-probe.mjs
```

#### 13

```sh
sed -i '' 's/i.target.x=p.x+speed\*\.25/i.target.x=p.x+Math.max(speed*.25,speed**2\/(2*.8*9))/' ../C-probe.mjs; node ../C-probe.mjs | tail -5; nl -ba src/small-match/player.ts | sed -n '255,286p;300,335p'; ls -lh ../runs/*summary*
```

#### 14

```sh
sed -E "s/for game in \[2201,2202,2203,83167\]:/for game in [2201,83167]:/;s/-base-/-swap-/g" ../C-sens.py | ../env/bin/python; ../env/bin/python - <<'PY'
import numpy as np,json
shots=[]
for game in [2201,2202,2203,83167]:
 shots += [e['speed'] for e in json.load(open(f'../runs/{game}-base-events.json')) if e['kind']=='strike' and e['action']=='shoot']
print(len(shots),np.percentile(shots,[0,25,50,75,100]))
print('fractions',sum([529,507,475,485]), sum([1785,1816,1725,1692]),sum([232,234,223,225]))
print('pooled',sum([1931,1853,1848,1831]),sum([12146,12058,12046,11797]))
PY
nl -ba src/eleven/decisions.ts | sed -n '259,328p;461,495p'; head -70 src/small-match/angles.ts
```

#### 15

```sh
cat > ../C-cause.mjs <<'JS'
import {match,reference} from './source/src/eleven/match.ts'
import {motor} from './source/src/small-match/movement.ts'
let frames=[...match(reference(83167),{seconds:11})].map(sample=>sample.frame)
for(let freeze of [false,true]){
 let f=frames[184],player=structuredClone(f.players[1]),boot=f.boots[1]
 let legs=new Map([[player.id,{phase:boot.phase,plant:boot.plant,swing:boot.swing,preparationSteps:0}]])
 let move=motor(legs),maxGap=0,minOther=1e9,minBall=1e9,atMin=0,minSpeed=10
 for(let tick=184;tick<=220;tick++){
  let {players,ball,intents}=frames[tick],p=players[1],i={...intents[1]}
  if(freeze&&tick<208)i.target=f.intents[1].target
  maxGap=Math.max(maxGap,Math.hypot(player.x-p.x,player.y-p.y))
  minOther=Math.min(minOther,...players.filter(q=>q.id!==p.id).map(q=>Math.hypot(q.x-p.x,q.y-p.y)))
  minBall=Math.min(minBall,Math.hypot(ball.x-p.x,ball.y-p.y))
  if(player.speed<minSpeed){atMin=tick;minSpeed=player.speed}
  if([184,192,200,208,220].includes(tick))console.log(freeze,tick,player.x,player.y,player.vx,player.vy,player.speed)
  for(let j=0;j<6;j++)move([player],[i])
 }
 console.log({freeze,maxGap,minOther,minBall,atMin,minSpeed})
}
JS
node ../C-cause.mjs; gh api repos/tony-ng-vn/Footbal-Manager/branches/coordination --jq '.commit.sha'
```

### Browser lookups

The following JSON records the exact web.run arguments.
The source links in the critique identify the studies directly.

```json
[
  {
    "open": [
      {
        "ref_id": "https://github.com/metrica-sports/sample-data"
      },
      {
        "ref_id": "https://github.com/SkillCorner/opendata"
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov Mohr Krustrup soccer fatigue sprint temporarily sprint performance match elite 5 sprints after match 2006"
      },
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov soccer 3 dimensional analysis ball foot impact 1000 fps impact instep speed foot ball experienced soccer kicking Shinkai"
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov Krustrup sprint time intense periods 2006 match fatigue glycogen % soccer"
      }
    ],
    "response_length": "short"
  },
  {
    "open": [
      {
        "ref_id": "https://github.com/metrica-sports/sample-data"
      },
      {
        "ref_id": "https://github.com/SkillCorner/opendata"
      }
    ],
    "response_length": "medium"
  },
  {
    "search_query": [
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov ball velocity m s instep kick maximal dominant foot soccer velocity Nunome ball speed comparison"
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "site:pmc.ncbi.nlm.nih.gov soccer 45 90 180 degrees cutting velocity turning soccer players angle braking primary study"
      }
    ],
    "response_length": "short"
  },
  {
    "open": [
      {
        "ref_id": "turn25view1",
        "lineno": 260
      },
      {
        "ref_id": "turn27search2"
      },
      {
        "ref_id": "turn26search0"
      }
    ],
    "response_length": "long"
  },
  {
    "search_query": [
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov soccer instep kick velocity m/s preferred leg 27 m/s ball speed Nunome asymmetric"
      }
    ],
    "response_length": "short"
  },
  {
    "click": [
      {
        "ref_id": "turn25view1",
        "id": 87
      }
    ],
    "response_length": "medium"
  },
  {
    "open": [
      {
        "ref_id": "https://pubmed.ncbi.nlm.nih.gov/16608767/"
      },
      {
        "ref_id": "https://pubmed.ncbi.nlm.nih.gov/16823350/"
      },
      {
        "ref_id": "https://pubmed.ncbi.nlm.nih.gov/16775559/"
      }
    ],
    "response_length": "long"
  },
  {
    "search_query": [
      {
        "q": "Change-of-direction ability in soccer is angle-specific 45 90 180 deficit time speed m/s -PMC"
      }
    ],
    "response_length": "medium"
  },
  {
    "open": [
      {
        "ref_id": "https://pubmed.ncbi.nlm.nih.gov/16608767/"
      }
    ],
    "response_length": "short"
  },
  {
    "open": [
      {
        "ref_id": "https://pubmed.ncbi.nlm.nih.gov/16823350/"
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "site:pubmed.ncbi.nlm.nih.gov \"Change-of-direction ability in soccer is angle-specific\""
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "site:pmc.ncbi.nlm.nih.gov Soccer elite ground contact times sprint 6 m/s 21.6 km/h running stance duration contact time football step length treadmill"
      }
    ],
    "response_length": "short"
  },
  {
    "search_query": [
      {
        "q": "\"Segmental dynamics of soccer instep kicking\" \"velocity\" preferred leg 32.1 m s 27.1 site:pubmed.ncbi.nlm.nih.gov OR site:tandfonline.com OR site:research.birmingham.ac.uk"
      }
    ],
    "response_length": "medium"
  }
]
```

### Image reads

I used view_image on the following files relative to the archive's parent directory.

- frames/open/060.jpg
- frames/open/070.jpg
- frames/open/080.jpg
- frames/pass/013.jpg
- frames/pass/014.jpg

### Saving this note

The final tool call wrote the accumulated text via a quoted shell heredoc into ../C.md, checked its line count with wc -l and checked for non-ASCII characters with LC_ALL=C grep -n '[^ -~]' ../C.md.

