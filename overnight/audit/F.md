# F. Architecture review of fa0d8af

**The match can miss a real boot collision while a swing is winding up or down.**
The same engine drives both match sizes, but the boot path and the speed used at impact disagree.

## Findings

1. **High. A slow swing can suppress a faster moving boot.**
   The motor advances the boot with the pelvis and facing, then reports swing as a separate scalar (`src/small-match/movement.ts:108-128`).
   The solver sweeps that path, substitutes the scalar along the heading for a prepared strike, and skips contact when that speed fails the closing test (`src/small-match/rules/contact.ts:152-172`).
   In seed 83167, tick 221, substep 5, away-8 closed at 2.303 m/s along the normal against a ball moving at 1.747 m/s.
   The solver used 0.171 m/s and recorded nothing until tick 222 under a different request.
   Replaying the identical substep with only the returned swing zeroed produced a touch at fraction 0.825.
   Seed 2201, tick 213, substep 2, home-10 reproduced it at fraction 0.496.
   Both unmodified 12-second event prefixes matched the supplied runs (commands 18-19).
   A controlled 4.075 m/s boot with 0.5 m/s swing let separation shrink to 0.194 m before the ankle yielded, versus a 0.210 m contact threshold (command 17, `src/small-match/engine.ts:250-252`, `src/small-match/ankle.ts:79-90`).
   Use one achieved boot trajectory for sweep and impulse, with one response per contact.
   Test both a carry and a pass against the same closing-speed invariant.

2. **Medium. The intent-driven ready stance is unreachable in 11v11 playback.**
   The recorder saves action and swing for inspection, but `Archive.frame` omits intents (`src/eleven/recording.ts:118-121,174-198`).
   The viewer passes these frames to the animator (`src/eleven-view/presentation.ts:25-31,89-91`).
   Its readiness branch therefore only gets braking, with a separate keeper stance (`src/body/match.ts:34-50,104-115`, `src/body/animation.ts:170-193`).
   At seed 83167, tick 27, the inspector showed away-9 passing with an 11 m/s request.
   Restoring just the original intents to those same decoded frames changed the brace weight from 0.249 to 0.708 (command 15).
   Preserve a per-tick readiness cue if this motion is intended.
   The measured difference is in pose inputs, with no claim about screen visibility.

## What survives removal

- The worker calls record, match, stream, motor and stepBall (`src/eleven/worker.ts:5-10`, `src/eleven/recording.ts:35-43`, `src/eleven/match.ts:120-122`, `src/small-match/engine.ts:146-161`).
  3v3 shares the engine and motor (`src/small-match/index.ts:11-14`, `src/small-match/engine.ts:281-288`).
  Body Lab's two-foot solver runs in its own session (`src/body/session.ts:49`, `src/body/controller.ts:207-216,253-257`).
  The match rig infers a side after impact (`src/body/contacts.ts:149-183`).
  Erasing returned phase and collapsing both support sides to one preserved all 64 and 32 events over 20 seconds in seeds 83167 and 2201.
  Forcing airborne support instead prevented kickoff in both three-second controls (command 27).
  The motor's internal gait remained active.
- **Research coupling is in the build.**
  Blocking research, Body Lab, both views, simulation-engine and external packages, and reducing the 2v1 module to its 0.4 m offset (`src/possession.ts:37`) preserved all 59 and 32 events in the first two worker packets (command 25).
  Hiding research from the TypeScript compiler changed zero diagnostics to 25, including checkpoint and drill imports (`src/pass-policy.ts:4-6`, `tests/eleven-keeper.test.ts:3`).
  The build checks all source and tests and bundles the MuJoCo lab (`package.json:11`, `tsconfig.json:13`, `vite.config.ts:33`, `src/body/browser-recovery.ts:1-3`).
  A standalone match build could exclude these inputs.
  I found no research policy on the live worker path.

## Command log

All shell commands ran from `/private/tmp/fm-independent.4WaIcvkI/source` in order.
The probes used process-local module hooks or a virtual compiler host.
No archive files were edited.
The revision label comes from the assignment.

```sh
# Command 1
pwd; ls -la ..; ls -la; ls docs; cat AGENTS.md

# Command 2
cat docs/ROADMAP.md docs/HANDOFF.md; ls -l ../runs; cat ../sample.mjs ../stock.json; cat package.json; ls src; ls simulation-engine

# Command 3
rg --files src/{eleven*,small-match,body,physics,match-view} | sort; cat vite.config.ts; rg -n 'physical|eleven|MuJoCo|watch|engine|body' README.md; rg -n 'research/|simulation-engine|mujoco|physics/' src eleven.html vite.config.ts; node --version; ls ../env; cat ../fixtures.log; ls ../frames

# Command 4
nl -ba src/small-match/engine.ts; nl -ba src/small-match/movement.ts

# Command 5
nl -ba src/eleven/match.ts; nl -ba src/eleven/worker.ts; nl -ba src/body/match.ts; cat src/body/contacts.ts

# Command 6
nl -ba src/body/contacts.ts | sed -n '1,210p'; nl -ba src/body/match.ts | sed -n '42,185p'; nl -ba src/eleven/recording.ts | head -240; nl -ba src/possession.ts | head -60

# Command 7
cat docs/biomechanics.md | head -95; cat src/eleven-view/presentation.ts; nl -ba src/body/match.ts | sed -n '52,195p'; cat tsconfig.json; rg -n '(player|eleven|match|M1|transfer)' docs/{body-lab,browser-walking,movement-lab}.md | head -45; ls tests; ls research; cat ../camera.log ../browser-tests.log

# Command 8
nl -ba src/small-match/rules/contact.ts | head -320; nl -ba src/small-match/ankle.ts; nl -ba src/small-match/rules/compression.ts | head -180

# Command 9
nl -ba src/physics/strike.ts; nl -ba src/small-match/turf.ts; head -100 tests/full-player.test.ts; rg -n 'swing|approach|offside|brain|support|observe|decision|target|pass' src/eleven/decisions.ts; cat src/small-match/model.ts; cat ../prediction.txt

# Command 10
nl -ba src/eleven/decisions.ts | sed -n '570,650p'; rg -n '(profile|sight|belief|observe|record|hook|route|launch|swing|recover|memory|opponent)' src/small-match/player.ts; nl -ba src/small-match/perception/sight.ts | head -155; nl -ba src/eleven-view/view.ts | grep -E 'new Worker|archive|action|inspect|postMessage|reference|pose|frame'; nl -ba src/eleven/recording.ts | head -53; rg -n 'import|export' src/body/controller.ts

# Command 11
nl -ba src/small-match/player.ts | sed -n '330,520p'; nl -ba src/small-match/perception/sight.ts; nl -ba src/eleven/coaching.ts | head -180; nl -ba src/body/controller.ts | sed -n '40,80p;145,215p'; rg -n 'import .*(pass-policy|forecast-trial|browser-recovery|browser-fit|pass-scenarios|pass-model)' src

# Command 12
nl -ba src/small-match/player.ts | sed -n '478,550p'; nl -ba src/small-match/perception/sight.ts | head -102; nl -ba src/body/match.ts | sed -n '57,128p'; nl -ba src/match-view/timeline.ts | head -195; nl -ba src/eleven-view/presentation.ts | head -45; cat ../runs/83167-base-summary.json | cut -c 1-620; rg -n '(brace|plant|swing|intent)' tests/eleven-*.ts tests/footballer.test.ts | head -55

# Command 13
nl -ba src/match-view/timeline.ts; rg -n 'brace|guard|swingTurn' src/body/{animation,boots,rig,match}.ts; nl -ba src/main.ts | head -55; rg -n 'script|modulepreload' dist/{index,eleven}.html; rg -n 'strike|touch|plant|spent' tests/small-engine.test.ts | head -55; nl -ba src/body/match.ts | sed -n '100,122p'; cat ../runs/83167-base-events.json | cut -c1-1400

# Command 14
rg -n '\b(brace|guard|swingTurn|cadence)\b' src/body; nl -ba src/lab.ts | head -85; rg -n '(src|href)=' index.html | head -20; cat src/body/detail.ts | head -55; nl -ba src/body/movement.ts | head -85; rg -n 'TIMING|reference|physical|gameplay|keeper' docs/match-lab.md | head -35; cat ../build.log | tail -36

# Command 15
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
registerHooks({load(url,c,next){
  if(url.endsWith('/body/match.ts')) return {shortCircuit:true,format:'module-typescript',source:readFileSync(new URL(url),'utf8').replace('function strip(', 'export function strip(')}
  return next(url,c)
}})
const {strip:keys}=await import('./src/body/match.ts')
const {strip}=await import('./src/eleven-view/presentation.ts')
const {record,Archive}=await import('./src/eleven/recording.ts')
const {reference,match}=await import('./src/eleven/match.ts')
const {parseMovements}=await import('./src/body/movement.ts')
const motion=parseMovements(readFileSync('public/motion/actions.bin').buffer)
const cfg=reference(83167)
const a=new Archive()
a.append(record(cfg).next().value)
let {frames}=strip(a,cfg,0), raw=Array.from(match(cfg,{seconds:8}),s=>s.frame)
let enriched=frames.map((f,i)=>({...f,intents:raw[i].intents}))
console.log(Object.keys(frames[27]), a.events[1])
for(let p of frames[0].players){
 let decoded=keys(motion,frames,p,false).keys, original=keys(motion,enriched,p,false).keys
 let j=frames[0].players.indexOf(p)
 let i=decoded.findIndex((k,i)=>original[i].brace-k.brace>.7 && a.traceTick(i)===i)
 if(i>=0 || p.id==='away-9'){
  if(i<0)i=27
  console.log(p.id,i,a.inspect(i,j).action,a.inspect(i,j).swing,decoded[i].brace,original[i].brace)
 }
}
JS

# Command 16
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const blocked=/\/(research|body|simulation-engine|eleven-view|match-view|node_modules)\//
let modules=[],first=[],seen=[]
registerHooks({load(url,c,next){
 if(blocked.test(url))throw Error(url)
 if(url.endsWith('.ts')) modules.push(url.split('/source/')[1])
 if(url.endsWith('/rules/contact.ts')) return {shortCircuit:true,format:'module-typescript',source:readFileSync(new URL(url),'utf8').replace('const touched = strike ?', 'if(strike)globalThis.trace(p,command,start[i],boot,t,normal,at,dx/DT,dy/DT,foot,restart); const touched = strike ?')}
 return next(url,c)
}})
const {reference,match}=await import('./src/eleven/match.ts')
let tick=0
globalThis.trace=(p,cmd,b,e,t,n,at,vx,vy,foot,r)=>{
 const dot=(v)=>v.x*n.x+v.y*n.y
 seen.push({tick,id:p.id,act:cmd.action,ball:{...at.position},start:b.plant,plant:e.plant,swing:e.swing,bootNormal:dot({x:vx,y:vy}),ballNormal:dot(at.velocity),used:dot(foot),t,restart:!!r})
}
const expected=JSON.parse(readFileSync('../runs/83167-base-events.json'))
let actual=[]
for(let {frame,events} of match(reference(83167),{seconds:60})){
 for(const ev of events.filter(e=>e.kind==='strike')){
 const s=seen.find(z=>z.id===ev.player && Math.hypot(ev.position.x-z.ball.x,ev.position.y-z.ball.y)<1e-7)
 if(s)first.push({...s,time:ev.time,speed:ev.speed,decisionTick:ev.decisionTick})
 }
 actual.push(...events);seen=[];tick=frame.tick
}
assert.deepEqual(actual,expected.slice(0,actual.length))
console.log(modules.length,actual.length,first.length,actual.filter(e=>e.kind==='strike').length)
console.log(first[0],first.filter(x=>x.bootNormal<=x.ballNormal).slice(0,3),first.filter(x=>x.plant!==x.start).slice(0,2))
JS

# Command 17
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import {motor} from './src/small-match/movement.ts'
import {stepBall} from './src/small-match/rules/contact.ts'
import {yieldToBall} from './src/small-match/ankle.ts'
import {DT} from './src/physics/types.ts'
for (const swing of [0,11]) {
 const p={id:'p',number:1,team:0,keeper:false,x:0,y:0,vx:4,vy:0,facing:0}
 const cmd={action:'pass',target:{x:8,y:0},facing:0,swing,reason:'pass'}
 const legs=new Map([['p',{phase:0,plant:-1,preparationSteps:6,swing:0}]])
 const start=[{x:.4,y:0,swing:0,plant:-1,phase:0}]
 const end=motor(legs)([p],[cmd])
 const ball={position:{x:.62,y:0,z:0},velocity:{x:1,y:0,z:0},spin:{x:0,y:0,z:0}}
 const result=stepBall(ball,[p],[cmd],{start,end,spent:new Set()},0)
 console.log({swing,footSpeed:(end[0].x-start[0].x)/DT,loaded:end[0].swing,kinds:result.contacts.map(c=>c.kind),out:result.ball.velocity.x,dist:result.ball.position.x-end[0].x})
 yieldToBall(new Map(),end,result.ball)
 console.log('after yield',result.ball.position.x-end[0].x)
}
JS

# Command 18
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
let tick=0,hits=[],flag=0
registerHooks({load(url,c,next){
 if(url.endsWith('/rules/contact.ts')) return {shortCircuit:true,format:'module-typescript',source:readFileSync(new URL(url),'utf8').replace('if ((foot.x - at.velocity.x)', 'if(strike && !restart && (foot.x-at.velocity.x)*normal.x+(foot.y-at.velocity.y)*normal.y<1e-6 && (dx/DT-at.velocity.x)*normal.x+(dy/DT-at.velocity.y)*normal.y>1e-6) globalThis.skip(p,command,dx/DT,dy/DT,at,normal,foot); if ((foot.x - at.velocity.x)')}
 return next(url,c)
}})
const {reference,match}=await import('./src/eleven/match.ts')
globalThis.skip=(p,cmd,vx,vy,at,n,foot)=>{
 let dot=v=>v.x*n.x+v.y*n.y
 hits.push({tick,id:p.id,act:cmd.action,boot:dot({x:vx,y:vy}),ball:dot(at.velocity),used:dot(foot)})
}
for(const seed of [83167,2201,2202,2203]){
 const expected=JSON.parse(readFileSync('../runs/'+seed+'-base-events.json'))
 let actual=[]
 hits=[]
 for(let {frame,events} of match(reference(seed),{seconds:70})){
  actual.push(...events);tick=frame.tick
 }
 assert.deepEqual(actual,expected.slice(0,actual.length))
 console.log(seed,actual.length,hits.length,hits.slice(0,2))
}
JS

# Command 19
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
registerHooks({load(url,c,next){
 if(url.endsWith('/small-match/engine.ts')) return {shortCircuit:true,format:'module-typescript',source:readFileSync(new URL(url),'utf8').replace('const result = stepBall(', 'globalThis.check(tick,s,stepBall,ball,players,intents,{ start: before, end: boots, spent, ankles },last?.team,restart,pitch,home); const result = stepBall(')}
 return next(url,c)
}})
const {reference,match}=await import('./src/eleven/match.ts')
for (const [seed,at,id] of [[83167,221,'away-8'],[2201,213,'home-10']]){
 globalThis.check=(tick,s,solve,...args)=>{
 if(tick!==at)return
 const [ball,players,intents,f]=args,i=players.findIndex(p=>p.id===id)
 const copy=structuredClone(args)
 copy[3].end[i].swing=0
 const a=solve(...structuredClone(args)),b=solve(...copy)
 if(!a.contacts.length && b.contacts.length){
 const e=f.end[i],u=f.start[i],d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
 console.log({seed,tick,s,id,request:intents[i].swing,actual:e.swing,startDistance:d(ball.position,u),endDistance:d(a.ball.position,e),unchanged:a.contacts.length,control:b.contacts.map(c=>[c.index,c.kind,c.fraction]),player:i,vel:a.ball.velocity,alt:b.ball.velocity})
 }
 }
 const actual=Array.from(match(reference(seed),{seconds:12}),s=>s.events).flat()
 const stored=JSON.parse(readFileSync('../runs/'+seed+'-base-events.json'))
 assert.deepEqual(actual,stored.slice(0,actual.length))
 console.log('matched',actual.length,stored.filter(e=>e.player===id && Math.abs(e.time-at/20)<.2))
}
JS

# Command 20
nl -ba src/body/browser-recovery.ts | head -22; nl -ba src/body/mujoco.ts | head -12; nl -ba src/pass-policy.ts | head -14; nl -ba src/forecast-trial.ts | head -8; nl -ba src/body/controller.ts | tail -27; nl -ba vite.config.ts | tail -8; nl -ba tsconfig.json; nl -ba package.json | head -29; rg -n 'body/controller|mujoco|research|step\(|makeBrain\(|playerMemory\(' src/{eleven,small-match,eleven-view,match-view} src/body/{controller,match,contacts,rig}.ts; nl -ba src/small-match/index.ts | head -92; rg -n 'swing.*strike|power|residual|cancel' tests/{eleven-feedback,small-movement,small-engine,live-rules}.test.ts | head -50

# Command 21
nl -ba src/eleven/decisions.ts | sed -n '1,180p'; nl -ba src/small-match/player.ts | sed -n '173,285p'; rg -n '^(export )?(function|const) ' src/eleven/*.ts | tail -80; rg -n 'import.*controller.ts|\bstep\(' src/body/{lab,session}.ts; cat ../runs/2201-base-events.json | cut -c 1-360

# Command 22
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import ts from 'typescript'
import {resolve} from 'node:path'
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile)
const {fileNames,options}=ts.parseJsonConfigFileContent(config.config,ts.sys,process.cwd())
for(const hide of [false,true]){
 const host=ts.createCompilerHost(options)
 const exists=host.fileExists.bind(host),read=host.readFile.bind(host)
 const allow=p=>!hide || !resolve(p).startsWith(resolve('research')+'/')
 host.fileExists=p=>allow(p)&&exists(p)
 host.readFile=p=>allow(p)?read(p):undefined
 const pr=ts.createProgram(fileNames,options,host)
 const errors=ts.getPreEmitDiagnostics(pr)
 console.log({hide,errors:errors.length})
 for (const d of errors.slice(0,15))console.log(d.file?.fileName.split('/source/').pop(),d.code,ts.flattenDiagnosticMessageText(d.messageText,' '))
}
JS

# Command 23
rg -n 'research/|mujoco' tests/eleven-*.ts; nl -ba src/eleven/formation.ts | head -95; nl -ba src/small-match/player.ts | sed -n '181,223p'; nl -ba src/eleven/decisions.ts | sed -n '224,291p'; nl -ba src/body/contacts.ts | sed -n '207,232p'; head -50 docs/match-lab.md; rg -n 'award|dead|held|chase|shot|strike|ball' src/eleven-view/view.ts | head -45

# Command 24
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
let swings=[]
registerHooks({load(url,c,next){
 if(url.endsWith('/rules/contact.ts') || url.endsWith('/body/contacts.ts'))return {format:'module-typescript',shortCircuit:true,source:readFileSync(new URL(url),'utf8').replace('if (strike) spent.add(index)','if (strike) {globalThis.hit(end[index]); spent.add(index)}').replace('function sequence(', 'export function sequence(')}
 return next(url,c)
}})
globalThis.hit=b=>swings.push([b.plant,b.swing])
const {reference}=await import('./src/eleven/match.ts')
const {Archive,record}=await import('./src/eleven/recording.ts')
const {strip}=await import('./src/eleven-view/presentation.ts')
const {sequence}=await import('./src/body/contacts.ts')
for (const seed of [83167,2201,2202,2203]){
 swings=[]
 const cfg=reference(seed), a=new Archive(),gen=record(cfg)
 for(let i=0;i<6;i++)a.append(gen.next().value)
 assert.deepEqual(a.events,JSON.parse(readFileSync('../runs/'+seed+'-base-events.json')).slice(0,a.events.length))
 const strikes=a.events.filter(e=>e.kind==='strike')
 let mismatch=[]
 for(const [i,e] of strikes.entries()){
  const {frames,impacts,first}=strip(a,cfg,e.time*20)
  const {keys}=sequence(e.player,frames,impacts)
  const k=keys.find(k=>Math.abs(k.time+first/20-e.time)<1e-8)
  if(!k?.plant || !k.swing || Math.abs(k.swing-swings[i][1])>=1.25)mismatch.push([e.time,e.player,e.action,swings[i],!!k?.plant,k?.swing])
 }
 console.log(seed,strikes.length,mismatch.length,mismatch.slice(0,4))
}
JS

# Command 25
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
let visited=[],packets=[],stop={}
registerHooks({load(url,c,next){
 if(/\/(research|body|simulation-engine|eleven-view|match-view|node_modules)\//.test(url))throw Error(url)
 if(url.endsWith('.ts')) visited.push(url.split('/source/')[1])
 if(url.endsWith('/possession.ts'))return {format:'module',shortCircuit:true,source:'export const OFFSET=.4'}
 return next(url,c)
}})
globalThis.self={postMessage(data,options){if(data.error)throw Error(data.error);packets.push(structuredClone(data,options));if(packets.length===2)throw stop}}
await import('./src/eleven/worker.ts')
const {reference,match}=await import('./src/eleven/match.ts')
for (const seed of [83167,2201]){
 packets=[]
 try{self.onmessage({data:reference(seed)})}catch(e){if(e!==stop && e.message!=='[object Object]')throw e}
 const events=packets.flatMap(p=>p.events)
 assert.equal(packets.length,2)
 assert.deepEqual(events,JSON.parse(readFileSync('../runs/'+seed+'-base-events.json')).filter(e=>e.time<19.95))
 console.log(seed,events.length,packets.map(p=>p.count))
}
console.log(visited)
JS

# Command 26
nl -ba src/small-match/player.ts | sed -n '54,175p'; rg -n 'intercept\(' src/{eleven,small-match}; rg -n 'export.*(Motion|step|choices|prepar)|from .*research|DEBUG' src/body/{browser-walking,browser-recovery,controller}.ts; nl -ba src/small-match/model.ts | sed -n '11,28p;76,109p'; rg -n 'prepare\(' src/match-view/{view,scene}.ts; nl -ba src/eleven-view/presentation.ts | sed -n '79,96p'; nl -ba src/small-match/rules/contact.ts | sed -n '152,175p'

# Command 27
NODE_DISABLE_COMPILE_CACHE=1 node --input-type=module <<'JS'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
let mode='flatten',n=0
globalThis.boot=b=>{ n+=Number(b.plant===1); return mode==='flatten'?{...b,phase:0,plant:b.plant?-1:0}:{...b,plant:0} }
registerHooks({load(url,c,next){
 if(url.endsWith('/small-match/movement.ts'))return {format:'module-typescript',shortCircuit:true,source:readFileSync(new URL(url),'utf8').replace('advance(p, intents[i], legs.get(p.id)!)','globalThis.boot(advance(p, intents[i], legs.get(p.id)!))')}
 return next(url,c)
}})
const {match,reference}=await import('./src/eleven/match.ts')
for(const seed of [83167,2201]){
 mode='flatten';n=0
 const out=Array.from(match(reference(seed),{seconds:20}),s=>s.events).flat()
 assert.deepEqual(out,JSON.parse(readFileSync('../runs/'+seed+'-base-events.json')).slice(0,out.length))
 console.log(seed,n,out.length)
 mode='airborne'
 console.log('all returned boots airborne',Array.from(match(reference(seed),{seconds:3}),s=>s.events).flat())
}
JS

# Command 28
test -f ../F.md && wc -lc ../F.md && head -5 ../F.md && tail -7 ../F.md && test "$(grep -c '^# Command ' ../F.md)" -eq 28 && LC_ALL=C awk '/[^ -~]/{print NR; exit 1}' ../F.md
```
