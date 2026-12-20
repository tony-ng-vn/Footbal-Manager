// One controller per fresh process. Compare identical fixed requests.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { drill,request,rolling,runner,withRunners } from './drills.ts'
import { examples } from './cases.mjs'
import { comparison } from './comparison.mjs'

const digest = x => hash('sha256',JSON.stringify(x))
const mode = process.argv[2]
const { run,make,strikeUsesTravel } = await comparison(mode)

function test(opening) {
  const state = drill(opening)
  const legs = new Map()
  state.options.motor = () => make(legs)
  const { replay,hits,rows } = run(state,{legs})
  let min = Infinity, max = -Infinity, speed = 0, clearance = Infinity, peakDeltaV = 0
  const previous = new Map()
  for (const r of rows) {
    for (const [i,p] of r.players.entries()) {
      const b = r.raw[i]
      const length = Math.hypot(b.x-p.x,b.y-p.y)
      min = Math.min(min,length)
      max = Math.max(max,length)
      if (!r.start) continue
      const a = r.start[i]
      const vx = (r.end[i].x-a.x)/DT, vy = (r.end[i].y-a.y)/DT
      speed = Math.max(speed,Math.hypot(vx,vy))
      const prior = previous.get(i)
      if (prior?.step===r.step-1) peakDeltaV = Math.max(peakDeltaV,Math.hypot(vx-prior.vx,vy-prior.vy))
      previous.set(i,{ vx,vy,step:r.step })
      if (r.ball && i===0 && r.ball.position.z<=.12)
        clearance = Math.min(clearance,Math.hypot(r.boots[i].x-r.ball.position.x,r.boots[i].y-r.ball.position.y)-contactDistance)
    }
  }
  return { hits,min,max,speed,clearance,peakDeltaV,path:digest(replay.frames.map(f=>f.ball)),
    commands:digest(replay.frames.map(f=>[f.intents,f.players])) }
}

const results = {}
function cancel(seconds,speed=0) {
  return { players:[runner(0,0)],ball:rolling(.64,0,speed),seconds:1.1,
    command:(_,t)=>request({ x:0,y:0 },0,t<seconds?7:0) }
}
for (const [name,opening] of Object.entries({
  ...examples, held:cancel(1), drawn:cancel(.15), moving:cancel(.20), incoming:cancel(.20,-.55),
  // Same incoming ball after an empty stroke. The boot has finished
  // returning when the request ends. Its residual load must not fire.
  late:{ ...cancel(1),ball:rolling(4.12,0,-4) },
  rest:{ ...cancel(0),ball:rolling(4.12,0,-4) },
})) {
  const r = test(opening)
  results[name] = r
  for (const n of new Set([2,3,6,22])) {
    if (n<=opening.players.length) continue
    const other = test(withRunners(opening,n))
    assert.deepEqual(other.hits,r.hits)
    assert.equal(other.path,r.path)
  }
  const first = r.hits[0]
  const speed = v=>v ? Math.hypot(v.x,v.y,v.z) : 0
  console.log(name,r.hits.length,first?.kind ?? 'miss',...[first?.time,speed(first?.travel),
    speed(first?.response),speed(first?.outgoing.velocity),r.min,r.max,r.speed,r.peakDeltaV,r.clearance]
    .map(v=>v?.toFixed(4)))
}
for (const name of ['miss','unreachable']) {
  assert.equal(results[name].commands,results.pass.commands)
  assert.equal(results[name].hits.length,0)
}
if (mode==='damped' || mode==='follow' || mode.startsWith('run-')) {
  assert.equal(results.drawn.hits.length,0)
  assert.equal(results.moving.hits.length,0)
  assert.equal(results.incoming.hits[0]?.kind,'strike')
  assert.equal(results.held.hits[0]?.kind,'strike')
  assert.equal(results.late.hits[0]?.kind,'touch')
  assert.deepEqual(results.late.hits,results.rest.hits)
}
if (mode!=='original') {
  const reference = JSON.parse(await readFile('artifacts/contact/trial-original.json','utf8'))
  for (const name of ['soft','contest','stationary']) assert.equal(digest(results[name]),digest(reference[name]))
  if (strikeUsesTravel) for (const r of Object.values(results)) assert(r.hits.every(h=>h.mismatch===0))
  else for (const [name,r] of Object.entries(results)) assert.deepEqual(r.hits[0],reference[name].hits[0])
}
if (process.argv.includes('--goals')) {
  const { goalTrial } = await import('./goal.mjs')
  const { regulation } = await import('../../src/eleven/formation.ts')
  function goal(change,count,reverse=false) {
    const state = goalTrial({ pitch:regulation,seconds:6,...change,count,reverse })
    state.options.motor = ()=>make(new Map())
    const { replay,hits } = run(state,{keep:()=>false})
    const exit = replay.events.find(e=>e.kind==='out' || e.kind==='goal')
    return { exit,hits:hits.filter(h=>!exit || h.time<=exit.time).map(({index,...h})=>h) }
  }
  results.goal = []
  for (const change of [{},{crossAt:.4},{crossAt:.6},{facing:15},{facing:-15},{turn:6},{turn:-6},{approach:6},{approach:28}]) {
    const pair = goal(change,2)
    assert.deepEqual(goal(change,22),pair)
    assert.deepEqual(goal(change,22,true),pair)
    if (strikeUsesTravel) assert(pair.hits.every(h=>h.mismatch===0))
    results.goal.push({ change,...pair })
    console.log(change,pair.hits.map(h=>h.kind),pair.exit?.kind)
  }
}
await mkdir('artifacts/contact',{recursive:true})
await writeFile('artifacts/contact/trial-'+mode+'.json',JSON.stringify(results)+'\n')
