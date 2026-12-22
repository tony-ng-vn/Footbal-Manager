import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
const root=pathToFileURL(process.cwd()+'/src/').href
const { simulate,substeps }=await import(root+'small-match/engine.ts')
const { makeBrain }=await import(root+'small-match/player.ts')
const { support }=await import(root+'small-match/team.ts')
const { motor }=await import(root+'small-match/movement.ts')
const { field }=await import(root+'small-match/model.ts')
const { firstExit }=await import(root+'small-match/rules/boundary.ts')
const { advance }=await import(root+'small-match/turf.ts')
const { DT,RADIUS }=await import(root+'physics/types.ts')
const read = path=>readFileSync(new URL(path,import.meta.url),'utf8').trim().split('\n').map(JSON.parse)
const [record]=read('football-after.jsonl').filter(r=>r.events.some(e=>e[0]==='goal'))
const {seed}=record
assert.equal(record.players,6)
const step=Math.floor(record.events.find(e=>e[0]==='goal')[5]/DT)
const brain=makeBrain(support,{})
let start
const replay=simulate({seed,seconds:15,brains:[brain,brain],motor},{inspect(n,ball){
  if(n===step)start=structuredClone(ball)
}})
assert.equal(hash('sha256',JSON.stringify(replay)),read('prefix-dev.jsonl').find(r=>r.seed===seed && r.players===6).replay)
const index=replay.events.findIndex(e=>e.kind==='goal')
const goal=replay.events[index],last=replay.events.slice(0,index).findLast(e=>e.kind==='strike'||e.kind==='touch')
const next=replay.events[index+1]
assert.ok(start && last.time<step*DT && goal.player===last.player)
assert.ok(!(replay.frameHits??[]).some(e=>e.time>=step*DT && e.time<=goal.time))
const free=structuredClone(start)
advance(free,{surface:'dry',wind:{x:0,y:0,z:0}},DT)
const a=start.position,b=free.position
const plane=field.length/2+RADIUS
assert.ok(a.x<plane && b.x>plane)
const fraction=(plane-a.x)/(b.x-a.x)
const y=a.y+fraction*(b.y-a.y),z=a.z+fraction*(b.z-a.z)
assert.ok(Math.abs(y)+RADIUS<=field.goalWidth/2 && z+2*RADIUS<=field.goalHeight)
const t=(step+fraction)*DT
assert.ok(Math.abs(t-goal.time)<1e-12 && Math.abs(goal.position.x-plane)<1e-12 && Math.abs(goal.position.y-y)<1e-12)
assert.equal(firstExit(a,{...b,x:plane-1e-6},last.team),undefined)
assert.equal(firstExit(a,b,last.team).kind,'goal')
assert.equal(goal.team,0)
assert.ok(next.kind==='restart' && next.restart==='kickoff' && next.team===1)
console.log(JSON.stringify({seed,step,tick:Math.floor(step/substeps),substep:step%substeps,fraction,last,goal,
  a,b,plane,y,z,postMargin:field.goalWidth/2-Math.abs(y)-RADIUS,barMargin:field.goalHeight-z-2*RADIUS,next},null,2))
