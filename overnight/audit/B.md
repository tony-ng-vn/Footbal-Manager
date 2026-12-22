# Critic B. What did the player know?

**Verdict.** A missed sighting can change who receives the ball.
The strongest concern is how fast an imperfect observation can redirect several players.
There is also little basis for attributing broad personalities to the footballers.

## A missed glance changed a pass

At 12.60 s on seed 2201, home-10 saw home-5 and requested a pass.
He struck at 12.983 s and home-5 touched it at 14.174 s.
Omitting only that sighting left a 50 ms memory, changed the aim from (-15.10, -1.74) to (1.76, 7.08) and delayed the pass until 13.518 s.
Away-8 touched it first at 14.236 s.
The request diverged at tick 252, bodies at 253 and ball at 260.
The check holds every earlier frame, other sighting and simultaneous request fixed at the intervention (tools/check-eleven-sight.mjs:54-82).
On seed 83167, tick 231, missing home-8 shifted the aim by 0.13 m and home-8 still received it.
These were the first qualifying live pass choices associated with actual pass strikes and fresh receivers in each opening.

## Where the information comes from

- The engine creates independent controllers and provides the sensor with the full 2D scene, self feedback and public restart signals (src/small-match/engine.ts:101-105,126-135).
The brain turns toward the prior gaze request, filters the scene, infers restart restrictions and decides before requesting its next gaze (src/small-match/player.ts:451-475,494-500).
- The sensor has a speed-dependent cone and geometric occlusion.
It measures velocity from positions, projects runners for at most 0.5 s, and forgets runners after 1.5 s and the ball after 0.85 s (src/small-match/perception/sight.ts:8-33,45-98).
The hidden path probe reproduced those cutoffs.
Visible coordinates are exact, with no height or spin and no distance-dependent measurement error in this sensor.
- Each observer estimates possession and cover from private tracks (src/eleven/decisions.ts:235-284,326-340,401-428).
Coaches have privileged pitch-wide positions and velocity to estimate threats once per live second (src/eleven/match.ts:47-91,120-129).
Four agreeing readings among up to six within 30 s can change shared support or line for at least a minute (src/eleven/coaching.ts:108-145).
The player policy can thus receive indirect tactical information through the shared plan.
Neither opening had such a change during the 20 s probes.

## Failed attempts to show privileged player knowledge

In two 20 s openings, moving an unseen opponent 1 m farther behind the gaze changed zero of 6,016 matched beliefs or requests, including 1,782 remembered opponents.
Adding 10 m/s to raw ball vx changed zero of 16,412 live requests.
These paired controllers retained real self feedback, with the original decisions driving physics.
They cover repeated ticks under fixed team instructions, with no independence or season-level claim.

Changing only ball y by 0.20 m at tick 200 implied a 4 m/s difference over one 50 ms sample.
Among the 16 observers tested, 10/11 seeing both paths changed destination by over 1 cm immediately, including three by over 1 m.
None of three seeing neither path changed, and two switched visibility.
On 83167, home-4 switched support to receive (7.90 m) and away-8 switched chase to press (5.00 m).
The race is reevaluated directly on each observation even though team shape has smoothing (src/small-match/player.ts:371-406, src/eleven/decisions.ts:275-284).
This measures intent only.
The next check should track whether these large changes persist to the next plant or reverse one frame later before adding reaction delays.

## Identity and learned habits

The two roster traits are peripheral vision and pass lead (src/eleven/decisions.ts:20,588-609, src/eleven/match.ts:25-44).
Changing home-10's name had no effect on intents, bodies, ball or events in either 20 s opening.
Changing peripheral from -0.09 to +0.07 on 83167 replaced a fresh ball with a 50 ms estimate at tick 183.
Changing lead from 0.92 to 1.17 shifted a controlled pass aim by 0.375 m.
A wider cone exposed an extra outlet in a synthetic scene and both choices still favored carrying.

The passer learns how far each teammate continues over a half-second pair of sightings (src/small-match/perception/runs.ts:13-34, src/small-match/player.ts:245-257,337-346).
With the same final four beliefs following 1.6 s out of view, an earlier stop by home-7 shortened the aim by 0.424 m.
Prior stops by home-8 or an opponent had no effect.
Neutralizing only home-10's learned multiplier on 2201 changed aim at 9.65 s.
The original produced a strike and immediate retouch by home-10 at 10.692 and 10.700 s.
With neutral lead, home-6 received at 12.060 s.
On 83167 an aim change at tick 193 yielded no body difference until tick 232.
The mechanism changes play, with no established performance gain.
It does not learn opponent habits, and player controllers restart each half (src/eleven/match.ts:100-121).

## Scope and provenance

I used the supplied fa0d8af archive, Node v26.15.0 and local scratch probes.
All 9,703 inherited seed 83167 events matched the independent run after removing the inherited period field.
The inherited perturbation resets self feedback, moves a hidden player by 30 percent of distance and reports a same-tick share only among responses (/tmp/fm-review/scripts/perturb.ts:39-52,74-89).
I used fresh paired probes for the numbers above.
No branch changes, training, video judgments or full-match personality claims.

## Command log

The first inventory ran from $REPO.
All remaining shell commands ran from /private/tmp/fm-independent.4WaIcvkI/source.
The report itself was written using the patch tool.

```sh

# Remaining commands use the archived source as working directory.
cat AGENTS.md .agents/skills/football-research/SKILL.md; wc -l docs/ROADMAP.md docs/HANDOFF.md research/experiments/README.md; cat ../sample.mjs; ls ../runs; cat /tmp/fm-review/raw/{style.txt,perturb.json,coherence.txt}; cat package.json

cat docs/ROADMAP.md docs/HANDOFF.md research/experiments/README.md; ls src/eleven; wc -l src/eleven/*; node -v

for f in src/eleven/match.ts src/eleven/coaching.ts src/eleven/formation.ts src/eleven/decisions.ts; do nl -ba "$f"; done

wc -l src/small-match/{engine,player,model}.ts src/small-match/perception/*; nl -ba src/small-match/perception/sight.ts; nl -ba src/small-match/perception/gaze.ts; rg -n 'observe|Sight|control|brain|sight|decide|contact|player|memory' src/small-match/engine.ts; rg -n 'peripheral|lead|profile|habit|experience|memory|sight|learn|plan|gaze' src/small-match/player.ts tests/*eleven*

nl -ba src/small-match/player.ts | sed -n '1,65p;170,275p;325,510p'; nl -ba src/small-match/perception/runs.ts; nl -ba src/small-match/engine.ts | sed -n '105,146p'; nl -ba src/eleven/decisions.ts | sed -n '1,90p'; nl -ba src/small-match/model.ts

ls /tmp/fm-review; cat /tmp/fm-review/raw/audit-83167.json; head -c 550 /tmp/fm-review/raw/events-83167.json; head -c 550 ../runs/83167-base-events.json; rg -n 'habit|adapt.*run|shorten|continuation' tests/; nl -ba src/eleven/decisions.ts | sed -n '149,290p'; rg -n 'perception|sight|habit|role|reaction|coach' docs/observer.md; ps -axo pid,etime,comm | rg '(node|python|agent-process)' | head -30

nl -ba tests/small-player.test.ts | sed -n '135,205p'; ls /tmp/fm-review/scripts; cat ../runs/83167-base-changes.json | head -c 650; nl -ba src/small-match/engine.ts | sed -n '72,110p'; cat docs/observer.md | head -45; rg -n 'check a single observation' -i -A14 docs/match-lab.md; node -e "const raw=require('/tmp/fm-review/raw/events-83167.json').map(({period,...e})=>e), local=require('../runs/83167-base-events.json'); console.log(raw.length,local.length,require('util').isDeepStrictEqual(raw,local))"

cat tools/check-eleven-sight.mjs; ls ../frames; head -c 1650 ../runs/2201-base-events.json; sed -n '1,100p' /tmp/fm-review/scripts/perturb.ts; ls ../env

cat > ../B-plan.txt <<'EOF'
Behavior probes at fa0d8af, single process, no new dataset, maximum 20 s simulated per opening plus four seconds after a chosen sighting.
On 2201 and 83167, compare the unchanged squad controller against a parallel copy fed identical inputs except for one hidden opponent moved farther back per available tick, retaining real feedback. Any change to intent with matched beliefs is evidence against isolation. Count belief mismatches separately.
Use the first live pass request selected for an actual strike with a fresh receiver after kickoff. Omit that receiver for one tick. Count changes to request, bodies, ball, contacts up to 4 s. No divergence is a negative result.
Run a matched synthetic pass using the full squad controller. Compare a continuous runner with a previous stop while holding the latest three observations fixed, then change the earlier runner identity. A shorter lead only on the same runner supports learning. Separately vary one profile field at a time within reference bounds, with a label change as a negative control. Check an opponent move beyond view and raw ball velocity. Look for immediate destination change when visible ball coordinates change. Report intent separately from actual outcomes.
EOF
cat ../B-plan.txt; cat src/small-match/perception/line.ts; cat src/small-match/perception/reach.ts

cat > ../B-play.mjs <<'EOF'
import {reference} from './source/src/eleven/match.ts'
import {formation} from './source/src/eleven/formation.ts'
import {squadBrain} from './source/src/eleven/decisions.ts'
import {stream} from './source/src/small-match/engine.ts'
import {motor} from './source/src/small-match/movement.ts'
import {isDeepStrictEqual as eq} from 'node:util'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=(seed,field)=>JSON.parse(readFileSync(new URL('./runs/'+seed+'-base-'+field+'.json',import.meta.url)))
for(const seed of [2201,83167]){
 const c=reference(seed), {pitch,teams,homeDirection:home,opening}=c, seconds=20
 assert(!read(seed,'changes').some(e=>e.tick<=400))
 const period=formation(seed,pitch,teams.map(t=>({roles:t.plan.roles,starter:t.starter})),home,opening)
 period.offside=c.offside
 const out={seed,pairs:0,remembered:0,differentBelief:0,differentIntent:0,speedPairs:0,differentSpeedIntent:0,visibleBall:0,staleBall:0,lostBall:0,players:0,press:0}
 const events=[],picks=new Map(),bodies=new Set()
 const brains=teams.map(({plan,roster},team)=>()=>{
  const abilities=new Map(roster.map(r=>[r.number,r]))
  let seen,other
  const mk=obs=>squadBrain(team,home,pitch,plan,abilities,obs,c.offside)()
  const original=mk(v=>{seen=v}),hidden=mk(v=>{other=v}),speed=mk()
  return s=>{
   const req=original(s),me=s.self
   const candidate=!s.restart && s.others.find(p=>{
    if(p.team===team || seen.others.some(o=>o.id===p.id&&o.age===0)) return false
    const x=p.x-me.x,y=p.y-me.y,d=Math.hypot(x,y)
    return d>=1&&Math.cos(Math.atan2(y,x)-seen.gaze)<-.7&&Math.abs(p.x+x/d)<52.5&&Math.abs(p.y+y/d)<34
   })
   if(candidate){
    out.pairs++; bodies.add(me.id)
    const p=candidate,x=p.x-me.x,y=p.y-me.y,d=Math.hypot(x,y)
    const r=hidden({...s,others:s.others.map(o=>o===p?{...p,x:p.x+x/d,y:p.y+y/d}:o)})
    if(seen.others.some(q=>q.id===p.id)) out.remembered++
    if(!eq(seen,other)) out.differentBelief++
    if(!eq(req,r)) out.differentIntent++
   } else hidden(s)
   const altered=speed({...s,ball:{...s.ball,vx:s.ball.vx+10}})
   if(!s.restart){
    out.speedPairs++;if(!eq(req,altered)) out.differentSpeedIntent++
    out[!seen.ball?'lostBall':seen.ball.age?'staleBall':'visibleBall']++
    if(req.action==='press')out.press++
   }
   if(!s.restart&&req.action==='pass'&&req.chosenAt===s.tick) {
    const id=req.reason.split(' ')[1], mate=seen.others.find(o=>o.id===id)
    if(mate?.age===0)picks.set(me.id+' '+s.tick,{observer:me.id,hide:id,tick:s.tick,ballAge:seen.ball?.age,req,mate})
   }
   return req
  }
 })
 for(const {frame,events:e} of stream({seed,period,seconds,motor,brains})){
  events.push(...e)
  for(const event of e)if(event.kind==='strike' && event.action==='pass' && frame.tick>=2) {
   const pick=Array.from(picks.values()).filter(u=>u.observer===event.player&&u.tick<=event.decisionTick).at(-1)
   if(pick&&pick.tick===last.intents[last.players.findIndex(p=>p.id===event.player)].chosenAt&&!out.pick)out.pick={...pick,event}
  }
  var last=frame
 }
 out.players=bodies.size
 assert.deepEqual(events,read(seed,'events').slice(0,events.length))
 out.events=events.length
 console.log(JSON.stringify(out))
}
EOF
node ../B-play.mjs

node --experimental-test-module-mocks tools/check-eleven-sight.mjs --seed 2201 --tick 252 --observer home-10 --hide home-5; node --experimental-test-module-mocks tools/check-eleven-sight.mjs --seed 83167 --tick 231 --observer home-10 --hide home-8

cat > ../B-choice.mjs <<'EOF'
import {reference} from './source/src/eleven/match.ts'
import {squadBrain} from './source/src/eleven/decisions.ts'
import {isDeepStrictEqual as eq} from 'node:util'
import assert from 'node:assert/strict'
const c=reference(2201), plan=c.teams[0].plan, profile=c.teams[0].roster[9]
function twin({lead=profile.lead,peripheral=profile.peripheral,name=profile.name}={}){
 let view
 const input=new Map([[10,{...profile,lead,peripheral,name}]])
 const decide=squadBrain(0,1,c.pitch,plan,input,b=>view=b)()
 return ({tick,others=[],ball={x:0,y:0},self={}})=>{
  const intent=decide({tick,self:{id:'home-10',team:0,number:10,keeper:false,x:-.9,y:0,facing:0,vx:0,vy:0,...self},
    others,ball:{vx:0,vy:0,...ball},justTouched:false,recovering:false})
  return {intent,view}
 }
}
const runner=(x,y=2,number=7,team=0)=>({x,y,number,team,id:(team?'away':'home')+'-'+number,facing:0,vx:0,vy:0,keeper:false})
function decision({stop=false,previous=7,enemy=0,...options}={}){
 const see=twin(options)
 for(let tick=0;tick<=11;tick++){
  const x=10-(stop?(tick===0?1:0):11-tick)*.1
  see({tick,others:[runner(x,2,previous,enemy)],ball:{x:-10,y:1}})
 }
 for(let tick=12;tick<44;tick++)see({tick,others:[],ball:{x:-10,y:1}})
 let last=[]
 for(let tick=44;tick<=47;tick++) last.push(see({tick,others:[runner(10+(tick-44)*.1)],ball:tick===47?{x:0,y:0}:{x:-10,y:1}}))
 return {history:last.map(q=>q.view),req:last.at(-1).intent}
}
const base=decision()
for(const opt of [{},{stop:true},{stop:true,previous:8},{stop:true,enemy:1},{lead:.92},{lead:1.17},{name:'Altered label'}]){
 const {history,req}=decision(opt)
 assert.deepEqual(history,base.history)
 console.log('pass',opt,'unchanged?',eq(base.req,req),req)
}
for(const peripheral of [-.12,.07]){
 const a=twin({peripheral})({tick:0,others:[runner(-4.4,9)]})
 console.log('edge',peripheral,a.view.others.map(p=>p.id),a.intent)
}
for(const y of [2,2.2]){
 const choose=twin()
 for(let tick=0;tick<10;tick++) choose({tick,ball:{x:7,y:2}})
 const a=choose({tick:10,ball:{x:7,y}})
 console.log('same-tick position',a.view.ball,a.intent)
}
for(const sign of [-1,1]){
 const choose=twin(),rows=[]
 for(let tick=0;tick<=33;tick++){
  const x=tick<2?3+tick*.1:-6
  const {view,intent}=choose({tick,ball:{x,y:tick<2?1:sign*3},others:[runner(x,tick<2?4:sign*2,4,1)]})
  if([0,1,11,18,19,31,32].includes(tick)) rows.push([tick,view.ball?.x,view.ball?.age,view.others[0]?.x,view.others[0]?.age,intent.action])
 }
 console.log('hidden path',sign,rows)
}
EOF
node ../B-choice.mjs

cat > ../B-memory-plan.txt <<'EOF'
Follow-up matched 20 s games on 2201 and 83167. For home-10 only, replace the learned run multiplier with the default 1, using a process-local mock of makeRunReader. Separately change home-10 name, lead to .92, and peripheral to .07. Retain all other settings and inputs. Compare first exact divergence in intent, physical players, ball, and next few touches, treating no divergence as negative evidence. This is diagnostic only. No claim about skill, skill transfer or rates.
EOF
cat > ../B-memory.mjs <<'EOF'
import {mock} from 'node:test'
import {isDeepStrictEqual as eq} from 'node:util'
import * as runs from './source/src/small-match/perception/runs.ts'
let altered=false
mock.module('./source/src/small-match/perception/runs.ts',{namedExports:{...runs,makeRunReader(...args){
 const original=runs.makeRunReader(...args)
 return b=>{
  const result=original(b)
  return altered && b.self.id==='home-10'?new Map():result
 }
}}})
const {reference,match}=await import('./source/src/eleven/match.ts')
for(const seed of [2201,83167]){
 const simulate=(variant={})=>{
  const config=reference(seed)
  Object.assign(config.teams[0].roster[9],variant)
  return Array.from(match(config,{seconds:20}))
 }
 altered=false
 const base=simulate()
 for(const mode of ['history','name','lead','peripheral']){
  altered=mode==='history'
  const other=simulate(altered?{}:{[mode]:({name:'Renamed',lead:.92,peripheral:.07})[mode]})
  const query=f=>base.findIndex((s,t)=>!eq(f(s),f(other[t])))
  const tick=query(s=>s.frame.intents),p=query(s=>s.frame.players),b=query(s=>s.frame.ball),e=query(s=>s.events)
  const show=a=>{
   if(tick===-1)return null
   const i=a[tick].frame.players.findIndex(r=>r.id==='home-10')
   const {action,aim,reason}=a[tick].frame.intents[i]
   return {action,aim,reason,events:a.slice(tick+1).flatMap(s=>s.events).filter(ev=>ev.kind==='strike'||ev.kind==='touch').slice(0,4).map(ev=>[ev.time,ev.kind,ev.player,ev.action])}
  }
  console.log(JSON.stringify({seed,mode,tick,p,b,e,normal:show(base),changed:show(other)}))
 }
}
EOF
node --experimental-test-module-mocks ../B-memory.mjs

nl -ba tools/check-eleven-sight.mjs | sed -n '18,97p'; rg -n 'TICK_HZ' src/types.ts; rg -n 'lead|peripheral|profile|habit|confidence|stamina|fatigue|morale|experience' src/eleven/{decisions,match,coaching}.ts src/small-match/{movement,player,model}.ts; ls -l ../frames/pass | head; cat ../prediction.txt; ls -l ../B-*; nl -ba /tmp/fm-review/scripts/perturb.ts | sed -n '23,43p;62,100p'

cat > ../B-delay-plan.txt <<'EOF'
To check whether immediate changes are confined to synthetic probes, feed an alternate squad brain the same stream through tick 199, then move ball y by +.2 m on tick 200 only. Use both sides' 4,5,6,8 on 2201/83167, mirroring the inherited defender selection. Count destination changes above 1 cm and 1 m at that decision, stratifying by visibility during that tick. No motion claim, no latency distribution.
EOF
cat > ../B-delay.mjs <<'EOF'
import {reference} from './source/src/eleven/match.ts'
import {formation} from './source/src/eleven/formation.ts'
import {squadBrain} from './source/src/eleven/decisions.ts'
import {stream} from './source/src/small-match/engine.ts'
import {motor} from './source/src/small-match/movement.ts'
import assert from 'node:assert/strict'
for(const seed of [2201,83167]){
 const {pitch,teams,homeDirection:home,opening}=reference(seed)
 const period=formation(seed,pitch,teams.map(t=>({roles:t.plan.roles,starter:t.starter})),home,opening)
 period.offside=true
 const brains=teams.map(({plan,roster},team)=>()=>{
  const ab=new Map(roster.map(r=>[r.number,r]))
  let v,w
  const mk=obs=>squadBrain(team,home,pitch,plan,ab,obs,true)()
  const a=mk(z=>v=z),b=mk(z=>w=z)
  return s=>{
   const i=a(s)
   if([4,5,6,8].includes(s.self.number)){
    if(s.tick===200){
     assert(!s.restart)
     const j=b({...s,ball:{...s.ball,y:s.ball.y+.2}})
     console.log(seed,s.self.id,v.ball?.age,w.ball?.age,i.action,j.action,Math.hypot(i.target.x-j.target.x,i.target.y-j.target.y))
    }else assert.deepEqual(i,b(s))
   }
   return i
  }
 })
 for(const s of stream({seed,period,seconds:10,motor,brains}))void s
}
EOF
node ../B-delay.mjs; nl -ba /tmp/fm-review/scripts/perturb.ts | sed -n '44,55p'

wc -l ../B.md; head -n 45 ../B.md; LC_ALL=C grep -n '[^ -~]' ../B.md | head; tail -n 6 ../B.md
```
