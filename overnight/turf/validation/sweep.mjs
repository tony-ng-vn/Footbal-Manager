// Falsification of the single-spin explanation at the held-out 3v3 step.
// Observe existing APIs only. Replay the isolated step with a counterfactual
// endpoint, with no change to the boot, contact search or impulse solver.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import '../original.mjs'
const read = path => readFileSync(new URL(path,import.meta.url),'utf8').trim().split('\n').map(JSON.parse)
const cases = read('trace-held.jsonl').filter(x => x.first && !x.first.matchedTurn)
assert.equal(cases.length,1)
const [{seed,players,first}] = cases
assert.equal(players,6)
const src = pathToFileURL(process.cwd()+'/src/').href
const { DT } = await import(src+'physics/types.ts')
const { advance: old } = await import(src+'small-match/turf.ts')
const { advance: corrected } = await import(src+'physics/motion.ts?frozen')
let mode, last, active, captured, calls, override
globalThis.free = (b, env, h) => {
  if (!active) return (mode === 'original' ? old : corrected)(b,env,h)
  const prior = structuredClone(b), before = structuredClone(b)
  const hit = corrected(b,env,h)
  assert.equal(old(prior,env,h),hit)
  const index = calls.length
  calls.push({index,before,h,hit,prior:structuredClone(prior),corrected:structuredClone(b),differs:!isDeepStrictEqual(b,prior)})
  if (mode === 'original') Object.assign(b,prior)
  if (index === override) {
    if (mode === 'position') b.position = prior.position
    if (mode === 'motion') Object.assign(b,{velocity:prior.velocity,spin:prior.spin})
  }
  return hit
}
registerHooks({resolve(spec,ctx,next) {
  if (spec==='../turf.ts' && ctx.parentURL===src+'small-match/rules/contact.ts')
    return {shortCircuit:true,url:'data:text/javascript,export const advance=globalThis.free'}
  return next(spec,ctx)
}})
const core = await import(src+'small-match/rules/contact.ts')
globalThis.threat = core.goalThreat
globalThis.observeStep = (...args) => {
  if (last!==first.step-1) return core.stepBall(...args)
  active=true
  calls=[]
  const input=structuredClone(args.slice(0,8))
  const result=core.stepBall(...args)
  captured={input,result:structuredClone(result),calls}
  active=false
  return result
}
registerHooks({resolve(spec,ctx,next){
  if (spec==='./rules/contact.ts' && ctx.parentURL===src+'small-match/engine.ts')
    return {shortCircuit:true,url:'data:text/javascript,export const goalThreat=globalThis.threat,stepBall=globalThis.observeStep'}
  return next(spec,ctx)
}})
const {simulate} = await import(src+'small-match/engine.ts')
const {makeBrain} = await import(src+'small-match/player.ts')
const {support} = await import(src+'small-match/team.ts')
const {motor} = await import(src+'small-match/movement.ts')

// Compute the rotation from the ordered segments, including every incident
// angular velocity and only the time remaining after the last impact.
function integral({contacts,ball,exit,stoppedAt}) {
  assert.equal(exit,undefined)
  assert.equal(stoppedAt,undefined)
  const portions=[...contacts.map(c=>[c.fraction,c.incident.spin]),[1,ball.spin]]
  return ['x','y','z'].map(key=>portions.reduce((sum,[end,w],i)=>
    sum + w[key]*((end-(i ? portions[i-1][0] : 0))*DT),0))
}
function run(name, which) {
  mode=name
  last=-1
  captured=undefined
  const brain=makeBrain(support,{})
  const replay=simulate({seed,seconds:15,brains:[brain,brain],motor},{turn(step,...xyz){
    last=step
    if (step===first.step) captured.rotation=xyz
  }})
  const row=read('prefix-held-'+which+'.jsonl').find(r=>r.seed===seed && r.players===6)
  assert.equal(hash('sha256',JSON.stringify(replay)),row.replay)
  assert.deepEqual(integral(captured.result),captured.rotation)
  return captured
}
const a=run('original','before'), b=run('fixed','after')
assert.deepEqual(a.input,b.input)
assert.deepEqual(b.rotation.map((v,i)=>v-a.rotation[i]),first.turnDelta)
const change=b.calls.find(c=>c.differs)
assert.ok(change.hit && change.prior.position.z===0 && change.corrected.position.z===0)
assert.deepEqual(change.before,first.witness.before)
assert.deepEqual(change,b.calls[change.index])
assert.deepEqual(a.calls.slice(0,change.index+1),b.calls.slice(0,change.index+1))
override=change.index
function isolate(name) {
  active=true
  calls=[]
  mode=name
  const result=core.stepBall(...structuredClone(b.input))
  active=false
  return result
}
assert.deepEqual(isolate('fixed'),b.result)
assert.deepEqual(isolate('original'),a.result)
const pos=isolate('position'), motion=isolate('motion')
const j=b.result.contacts.findIndex((c,i)=>!isDeepStrictEqual(c,a.result.contacts[i]))
assert.ok(j>0)
const prior=b.result.contacts[j-1], selected=b.result.contacts[j]
assert.ok(Math.abs(change.h-(1-prior.fraction)*DT)<1e-15)
assert.ok((selected.fraction-prior.fraction)*DT < first.witness.flight)
assert.ok(selected.incident.position.z>0)
assert.deepEqual(pos.contacts.slice(0,j+1),a.result.contacts.slice(0,j+1))
assert.deepEqual(motion.contacts.slice(0,j+1),b.result.contacts.slice(0,j+1))
const compact = result => result.contacts.map(c=>({fraction:c.fraction,player:b.input[1][c.index].id,
  kind:c.kind,clearance:c.incident.position.z}))
console.log(JSON.stringify({seed,step:first.step,tick:first.tick,substep:first.substep,
  original:compact(a.result),corrected:compact(b.result),firstChangedCall:override,firstChangedContact:j,
  actualContactMs:(selected.fraction-prior.fraction)*DT*1000,predictedLandingMs:first.witness.flight*1000,
  contactTimeChangeNs:(selected.fraction-a.result.contacts[j].fraction)*DT*1e9,
  endpointDeltaMetres:Math.hypot(change.corrected.position.x-change.prior.position.x,change.corrected.position.y-change.prior.position.y),
  positionOnlyRestoredContact:pos.contacts[j].fraction,motionOnlyContact:motion.contacts[j].fraction,
  positionOnlyRecoveredFullStep:isDeepStrictEqual(pos,a.result),motionOnlyUnchangedFullStep:isDeepStrictEqual(motion,b.result),
  correctedTurn:b.rotation,originalTurn:a.rotation,integratedExactly:true},null,2))
