# Independent review A. Simulation and numerical physics

I reviewed the supplied archive of fa0d8af952a83b95c6d4e3617247448be6d6aa90 in read-only mode.
The contact source matched that commit byte for byte.
Coordination was at 38e33b92d94c68ce96c3c90715a6892daf056bcf on both checks.
I had no publishing assignment.

**Verdict.** I found a deterministic reduced physical simulation with real free-ball motion, a reproducible collision miss and limits on how literally to interpret the player's body.
My most useful next regression would cover a ball descending into a boot during a glancing pass.

## Findings

1. **A descending ball can cross the boot without registering a touch.**
   In `src/small-match/rules/contact.ts:154-157`, the sweep checks height once, at the first planar entry.
   If the ball descends into reach afterwards and is receding at the next step, the second sweep rejects it at line 171.
   I placed a stationary effective boot at (0,0) and started the ball at (.06,.205,.124) m with velocity (-10,0,-1) m/s.
   At 5 ms the free path is still closing, at .205245 m horizontally and .118879 m high, inside both engine thresholds of .21 and .12 m (`src/small-match/model.ts:14-15`, `src/small-match/ankle.ts:9-14`).
   The full stream yielded zero touches over 50 ms and y stayed .205.
   Lowering initial height by 5 mm gave one touch and y reached .317373.
   Starting the solver 4 ms along the original free path also gave one touch.
   This is sensitivity to where contact falls within a step.
   Its incidence in normal play is unknown.
   A regression should test overlapping horizontal and height intervals while closing, including a just-too-high miss.
   See `A-contact.mjs` and `A-contact.txt`.

2. **One effective boot can overlap another, and the powered swing is a separate scalar.**
   The motor constrains body pairs and posts then derives a point 40 cm in front of each player (`src/small-match/movement.ts:52-105,121-128,139-142`, `src/possession.ts:37`).
   Ankle response clears posts and the ball (`src/small-match/ankle.ts:70-90`).
   In my 83167 live samples, body separation stayed at or above .640 m, and low-ball to boot distance stayed at or above .208 m within rounding, including 2 mm compliance.
   But 1,682 player-pair samples had boot centres closer than two .10 m radii.
   At 2574.45 s away-9 and home-10 reached .00562 m separation, about .41 s after their last pass contest.
   These are effective points at 20 Hz, so neither rendered mesh overlap nor 1,682 distinct tackles follows.
   In a stationary motor probe, a swing request of 12 m/s produced a .704 m/s strike after preparation at .5 m/s achieved swing with zero point displacement.
   The same pose with zero request left the ball still.
   Powered impulses use facing times achieved swing, while passive contacts use point displacement over time (`src/small-match/rules/contact.ts:164-172`).
   This is an intentional model simplification.
   Actual articulated foot speed and contact fidelity require separate evidence.

3. **Contact counts overstate football actions.**
   Seed 83167 had 25 contact records from 1326.838881 to 1326.935388 s in the away-2 and home-11 duel, one powered.
   Seed 2201 had 29 from 4174.026069 to 4174.125 s, all passive.
   The solver can credit simultaneous impulses and stores each individually (`src/small-match/rules/contact.ts:93-106,223-232`, `src/small-match/engine.ts:173-175`).
   Group sustained contacts for reporting and retain raw impulses for adjudication.

## Checks and rejected claims

- I ran Node 26.15.0 through all 108,001 clock samples of 83167 in `A-match.mjs`.
  All 9,703 ordered events, the final frame and coach changes matched the corresponding JSON hashes in the sibling base run and both inherited raw captures.
  Repeating the first 12 seconds gave zero differing sample hashes.
  The final score was 2-1.
  This does not establish every-frame parity across browsers, resumable checkpoints, other platforms or different physical step sizes.
- The clock is 20 Hz with six 120 Hz physical substeps (`src/types.ts:2`, `src/physics/types.ts:14`, `src/small-match/engine.ts:13-16,146-161`).
  There is one shared engine for the two periods (`src/eleven/match.ts:106-122,131-146`).
  I reject a claim of predetermined goals or possession attaching the ball.
  The simulator increments scores from exits, tracks control separately and explicitly places the ball at restarts (`src/small-match/engine.ts:112-125,238-275`, `src/small-match/rules/boundary.ts:69-95,116-120`).
  All three 83167 goals occurred at absolute x = 52.61 m.
  At 2402.116 s home-9 shot, away-1 touched twice at 2402.978 and 2403.025, then the ball crossed at 2403.470.
  A defender as last toucher is consistent with a deflection.
- I found 59 player samples with velocity changes above 4 m/s in 50 ms, maximum 5.597 m/s.
  The inherited reversal count cannot be interpreted as this quantity.
  Steering acceleration is limited separately from inter-player impulses (`src/small-match/movement.ts:31-46,84-95`).
  I did not isolate a free-running acceleration violation.
  I also found no consecutive live frame pair with ball displacement above .25 m, ball below boot height within .1 m of a root at the endpoint, and zero intervening events.
  Close root proximity alone cannot prove that a ball passed through a leg.
- The duel and goal overview images were too wide to judge point contact.
  I used numerical events and frames.
  No code changes, training, release work or full test suite were part of this review.

## Shell command record

The first block ran in the original checkout.
Every subsequent block ran in the supplied archive root.
Initial inventory included a missing optional version-file glob.
An early stream fixture named a missing last toucher and failed.
I corrected the fixture and reran it.
I exclude that fixture error from the findings.
I also viewed duel.jpg and goal.jpg with the image viewer.

```sh
pwd
ps -eo pid,etime,comm | head -50
ls -la /private/tmp/fm-independent.4WaIcvkI
ls /private/tmp/fm-independent.4WaIcvkI/source
ls -la ~/.local/bin/agent-process
```

```sh
cat AGENTS.md
head -80 docs/ROADMAP.md
head -80 docs/HANDOFF.md
ls -l ../runs ../frames /tmp/fm-review/raw
cat ../sample.mjs
git -C $REPO ls-remote origin refs/heads/coordination
```

```sh
ls ../runs ../frames src/eleven
cat /tmp/fm-review/raw/reversal-83167.json
head -80 .agents/skills/football-research/SKILL.md
head -35 research/experiments/README.md
git -C $REPO ls-tree --name-only 38e33b92d94c68ce96c3c90715a6892daf056bcf
node --version
rg -n 'physics|Physical|contact|collision|eleven' README.md | head -35
```

```sh
cat src/eleven/match.ts
cat ../runs/83167-base-summary.json | cut -c1-1400
git -C $REPO ls-tree -r --name-only 38e33b92d94c68ce96c3c90715a6892daf056bcf orders | tail -20
cat docs/HANDOFF.md | tail -36
ls src
```

```sh
ls -R src/small-match src/physics
nl -ba src/small-match/engine.ts | sed -n '1,350p'
git -C $REPO grep -lE 'physical-player|physics|broadcast|"all"' 38e33b92d94c68ce96c3c90715a6892daf056bcf -- orders
cat /tmp/fm-review/raw/play-83167-a.json
```

```sh
git -C $REPO show 38e33b92d94c68ce96c3c90715a6892daf056bcf:orders/20261220-physics.json
git -C $REPO grep -l '"all"' 38e33b92d94c68ce96c3c90715a6892daf056bcf -- orders
nl -ba src/small-match/rules/contact.ts
nl -ba src/small-match/movement.ts
```

```sh
nl -ba src/small-match/model.ts | head -150
nl -ba src/small-match/ankle.ts
nl -ba src/small-match/rules/boundary.ts | head -150
nl -ba src/small-match/turf.ts
rg -n 'DT|RADIUS|OFFSET|TICK_HZ' src/physics/types.ts src/possession.ts src/types.ts
cat ../env/*version* || true
cat ../runs/83167-base-summary.json | tail -c 1200
head -c 300 /tmp/fm-review/raw/simpos-3101.json
```

```sh
ls -lah ../env
node --input-type=module <<'NODE'
import fs from 'node:fs'
const events=JSON.parse(fs.readFileSync('../runs/83167-base-events.json'))
for(const e of events.filter(e=>e.time>1326.75&&e.time<1327.1 || e.kind==='goal')) console.log(e.time,e.kind,e.player,e.action,e.position.x.toFixed(5),e.position.y.toFixed(5),e.speed?.toFixed(4))
NODE
ls tests | rg 'boot|contact|strike|physics|movement|eleven'
nl -ba src/physics/strike.ts | head -130
nl -ba src/physics/motion.ts | head -130
cat cloud/env.sh | head -55
```

```sh
cat > ../A-protocol.txt <<'EOF'
Diagnostic review only. No gameplay changes or training.
1. Compare one canonical 83167 replay with previously captured ordered event, coach and final hashes and a 12-second repeat of all frames. Reject exact replay for any mismatch. Limit one full run plus the 12 seconds, one CPU. Measure minimum player separation, boot separation, and count close live ball-root passages at 20 Hz. Only name a passage if the boot never touched in that interval. 
2. Test whether a closing ground contact can be skipped while a ball descends. Change initial ball height only with a static boot and identical speed. Flag any missed interval that goes from outside to overlapping below bootHeight while still closing. Limit eight synthetic steps. 
3. Test whether powered speed comes from the boot chord. Vary only the requested swing of a stationary player in an otherwise identical motor path. Flag a strike if the ball accelerates on zero chord. Limit 60 steps. 
EOF
ps -eo pid,etime,comm | rg '/node$|agent-process|/bun$'
cat ~/.local/bin/agent-process | head -80
nl -ba src/eleven/formation.ts | head -80
cat /tmp/fm-review/raw/play-83167-b.json
```

```sh
cat > ../A-match.mjs <<'NODE'
import {match,reference} from './source/src/eleven/match.ts'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const seed=83167
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const first=Array.from(match(reference(seed),{seconds:12}),hash)
const events=[],changes=[],min={},count={root:0,overlap:0},passages=[]
let prev,last,ticks=0,frameDiff=0,bootPairCount=0,greatestJump=0,jumps=0
const d=(p,q)=>Math.sqrt((p.x-q.x)**2+(p.y-q.y)**2)
for (const s of match(reference(seed))) {
 const f=s.frame,b=f.ball,ps=f.players,bs=f.boots,t=f.tick/20
 if(f.tick!==ticks++)throw Error('clock')
 if(t<=12&&hash(s)!==first[f.tick])frameDiff++
 events.push(...s.events);changes.push(...s.changes);last=f
 if(f.restart||s.halfEnd){prev=undefined;continue}
 const record=(key,num,...other)=>{if(!min[key]||min[key][0]>num)min[key]=[num,t,...other]}
 for(let i=0;i<ps.length;i++){
   const p=ps[i],a=bs[i]
   if(prev){const q=prev.players[i],dv=Math.hypot(q.vx-p.vx,q.vy-p.vy);if(dv>4)jumps++;greatestJump=Math.max(greatestJump,dv)}
   for(let j=0;j<i;j++){
    const q=ps[j],c=bs[j]
    const gap=d(p,q),foot=d(a,c)
    if(gap<(min.players?.[0]??1e10))record('players',gap,p.id,q.id)
    if(foot<(min.feet?.[0]??1e10))record('feet',foot,p.id,q.id)
    if(foot<.2)bootPairCount++
   }
   if(b.z>.12)continue
   const root=d(p,b),boot=d(a,b)
   if(boot<.208-1e-9)count.overlap++
   if(root<.1)count.root++
   record('root',root,p.id,boot)
   record('boot',boot,p.id,root)
   if(prev&&root<.1&&!s.events.length&&d(prev.ball,b)>.25)passages.push({t,id:p.id,root,boot,speed:d(prev.ball,b)*20})
 }
 prev=f
}
const hashes={eventHash:hash(events),finalHash:hash(last),coachHash:hash(changes)}
const compare=path=>{const obj=JSON.parse(readFileSync(path));return Object.keys(hashes).every(k=>hashes[k]===obj[k])}
console.log({seed,ticks,score:last.score,min,count,jumps,greatestJump,bootPairCount,events:events.length,frameDiff,hashes,replays:['../runs/83167-base-summary.json','/tmp/fm-review/raw/play-83167-a.json','/tmp/fm-review/raw/play-83167-b.json'].map(compare),passages:passages.length,examples:passages.slice(0,6)})
NODE
AGENT_PROCESS_STATE_DIR="$PWD/../A-proc" ~/.local/bin/agent-process run --name independent-physics-replay --ttl 150 -- node ../A-match.mjs > ../A-match.txt
cat ../A-match.txt
```

```sh
cat > ../A-contact.mjs <<'NODE'
import {stepBall} from './source/src/small-match/rules/contact.ts'
import {motor} from './source/src/small-match/movement.ts'
import {advance} from './source/src/small-match/turf.ts'
import {DT} from './source/src/physics/types.ts'
const vec=(x=0,y=0,z=0)=>({x,y,z})
const p={id:'probe',team:0,number:1,keeper:false,x:-.4,y:0,vx:0,vy:0,facing:0}
const hold={action:'shoot',target:{x:p.x,y:p.y},facing:0,swing:0,reason:'probe'}
const env={surface:'dry',wind:vec()}
const boot=[{x:0,y:0,phase:0,plant:-1,swing:0}]
const feet={start:boot,end:boot,spent:new Set()}
for (const z of [.119,.124]){
 let ball={position:vec(.06,.205,z),velocity:vec(-10,0,-1),spin:vec()}
 let free=structuredClone(ball)
 advance(free,env,.005)
 const {x,y}=free.position
 console.log('z',z,'free 5ms',free.position,'d',Math.hypot(x,y),'relative dot',x*free.velocity.x+y*free.velocity.y)
 for(let i=0;i<2;i++){
   const result=stepBall(ball,[p],[hold],feet,0)
   ball=result.ball
   console.log('step',i+1,'contacts',result.contacts.length,'x',ball.position.x,'y',ball.position.y,'z',ball.position.z)
 }
}
for (const swing of [0,12]) {
 const move=motor(),q={...p},intent={...hold,swing}
 let before=boot,ball={position:vec(.21),velocity:vec(),spin:vec()},maxChord=0,spent=new Set()
 for(let i=0;i<30;i++){
   const after=move([q],[intent])
   const result=stepBall(ball,[q],[intent],{start:before,end:after,spent},0)
   maxChord=Math.max(maxChord,Math.hypot(before[0].x-after[0].x,before[0].y-after[0].y))
   if(result.contacts.length||i===29){console.log({swing,maxChord,i,stepsAtStart:i*DT,achieved:after[0].swing,kind:result.contacts[0]?.kind,speed:result.contacts[0]?.speed,velocity:result.ball.velocity});break}
   ball=result.ball;before=after
 }
}
NODE
node ../A-contact.mjs | tee ../A-contact.txt
ls -lah ../A-match.txt
cat ../A-match.txt
```

```sh
cat >> ../A-contact.mjs <<'NODE'
import {stream} from './source/src/small-match/engine.ts'
for (const z of [.119,.124]){
 const from={seed:1,tick:0,players:[{...p}],spent:new Set(),boots:structuredClone(boot),score:[0,0],ankles:new Map(),ball:{position:vec(.06,.205,z),velocity:vec(-10,0,-1),spin:vec()},last:{time:0,kind:'touch',team:1,player:'other',position:{x:.06,y:.205}},eventCount:1}
 const brain=()=>()=>hold
 const samples=[...stream({seed:1,seconds:.05,motor,brains:[brain,brain]},{from,inspect(step,b,boots){
 if(step<3)console.log('step',step,'ball',b.position,'boot',boots[0].x,boots[0].y)
 }})]
 console.log('stream start z',z,'events',samples[1].events,'after 50 ms',samples[1].frame.ball)
}
NODE
node ../A-contact.mjs | tee ../A-contact.txt
cat ../A-match.txt
```

```sh
sed -i '' "s/team:1,player:'other'/team:0,player:'probe'/" ../A-contact.mjs
node ../A-contact.mjs | tee ../A-contact.txt | tail -18
cat ../A-match.txt
ps -p 7001 -o pid,comm,etime,time,%cpu
```

```sh
rg -n 'ground|air|height|pressure|collision|boot|physical' docs/match-lab.md | head -28
rg -n 'held|same|replay|120|contact|speed' tests/small-movement.test.ts | head -50
nl -ba src/small-match/rules/compression.ts | head -170
rg -n 'elapsed|ticks|time|simulation' src/eleven/recording.ts | head -35
ls ../frames/duel | head
cat ../A-match.txt
```

```sh
ps -p 7001 -o pid,comm,etime,time,%cpu
cat ../A-match.txt
node --input-type=module <<'NODE'
import fs from 'node:fs'
for(const name of fs.readdirSync('../runs').filter(n=>n.endsWith('-events.json'))){
 const e=JSON.parse(fs.readFileSync('../runs/'+name))
 let c=e.filter(ev=>ev.kind==='touch'||ev.kind==='strike')
 const counts=c.map((ev,i)=>{let l=i;while(l&&c[l-1].time>=ev.time-.1)l--;return {n:i-l+1,from:c[l].time,to:ev.time,swings:c.slice(l,i+1).filter(e=>e.kind==='strike').length}})
 console.log(name,counts.sort((a,b)=>b.n-a.n)[0],e.filter(e=>e.kind==='goal'))
}
NODE
```

```sh
node --input-type=module <<'NODE'
import fs from 'node:fs'
const events=JSON.parse(fs.readFileSync('../runs/83167-base-events.json'))
for (const t of [353.06822,1631.39798,2160.8,2403.46989,2574.45]) {
  for (const e of events.filter(e=>e.time>t-2&&e.time<t+.15)) console.log(e.time,e.kind,e.player,e.action,e.position.x.toFixed(4),e.position.y.toFixed(4),e.speed?.toFixed(4))
}
NODE
nl -ba src/eleven/match.ts | sed -n '102,153p'
nl -ba src/small-match/angles.ts | head -85
rg -n 'ball.*body|body.*ball|boot.*boot|effective boot|swing' tests/small-*.test.ts | head -36
git -C $REPO ls-remote origin refs/heads/coordination
```

```sh
cat >> ../A-contact.mjs <<'NODE'
const shifted={position:vec(.06,.205,.124),velocity:vec(-10,0,-1),spin:vec()}
advance(shifted,env,.004)
const later=stepBall(shifted,[p],[hold],feet,0)
console.log('offset 4ms',shifted.position,later.contacts.length,later.contacts[0]?.kind)
NODE
node ../A-contact.mjs | tee ../A-contact.txt | tail -2
git -C $REPO rev-parse 'fa0d8af^{commit}'
git -C $REPO show fa0d8af:src/small-match/rules/contact.ts | cmp - src/small-match/rules/contact.ts
```

```sh
test -s ../A.md && wc -l ../A.md && tail -10 ../A.md
```
