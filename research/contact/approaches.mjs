// Fixed commands before live decisions in receipt.mjs. Run against a
// regulation period export. Never condition a command on the ball or a hit.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { cos,sin,atan2 } from '../../src/small-match/angles.ts'
import { comparison } from './comparison.mjs'
import { goalTrial } from './goal.mjs'

const mode = process.argv[2], panel = process.argv[3]
assert(['turn','pace','cut'].includes(panel))
const { run,make,strikeUsesTravel } = await comparison(mode)
const { simulate } = await import('../../src/small-match/engine.ts')
const digest = v=>hash('sha256',JSON.stringify(v))
const magnitude = v=>Math.hypot(v.x,v.y,v.z??0)

function* starts() {
  if (panel==='turn') {
    for (const swing of [7,9,12]) for (const on of [.05,.2,.4,.55])
      for (const turn of [0,-6,6]) for (const offset of [0,.25,1.5])
        yield { swing,on,turn,offset,pace:2,approach:0 }
  } else if (panel==='cut') {
    for (const on of [.15,.30]) for (const turn of [-14,14])
      for (const pace of [1.45,2.75,4.2]) for (const approach of [-27,16])
        for (const offset of [0,-.33,.33,1.5]) yield { swing:9.75,on,turn,offset,pace,approach }
  } else {
    for (const swing of [8.1,10.5,11.75]) for (const on of [.1,.35])
      for (const pace of [.7,3.2,4.6]) for (const approach of [-19,0,23])
        for (const offset of [0,.28,1.5]) yield { swing,on,turn:0,offset,pace,approach }
  }
}

function exercise({ swing,on,turn,offset,pace,approach },count,reverse=false) {
  const { from,options,passer,guard } = goalTrial({ count,turn,approach,reverse,seconds:1.6 })
  options.seed = from.seed = 2
  const course = approach*Math.PI/180
  const { x,y } = from.ball.position
  from.ball.position.x -= offset*sin(course)
  from.ball.position.y += offset*cos(course)
  for (const team of [from.players,options.period.players]) {
    const p = team.find(p=>p.id===passer)
    Object.assign(p,{ speed:pace,vx:cos(p.facing)*pace,vy:sin(p.facing)*pace })
  }
  const i = from.players.findIndex(p=>p.id===passer)
  const j = from.players.findIndex(p=>p.id===guard)
  const program = options.brains[0]
  const brain = ()=>{
    const decide = program()
    return input=>{
      const q = decide(input)
      if (input.self.id!==passer || input.restart) return q
      const t = input.tick/TICK_HZ
      return t>=on && t<1.2 ? { ...q,action:'pass',swing } : { ...q,action:'chase',swing:0 }
    }
  }
  options.brains = [brain,brain]
  const legs = new Map(), states = new Map(), phases = []
  options.motor = ()=>{
    const move = make(legs,states)
    return (players,intents,...pitch)=>{
      const boots = move(players,intents,...pitch)
      if (count===2) phases.push(states.get(passer)?.stage)
      return boots
    }
  }
  // The engine advances the supplied runners in place.
  const { replay,rows,hits } = run({ options,from:structuredClone(from) },{ keep:()=>count===2 })
  const exit = replay.events.find(e=>['out','goal','offside'].includes(e.kind))
  const active = hits.filter(h=>!exit || h.time<=exit.time)
  if (strikeUsesTravel) assert(active.every(h=>h.mismatch===0))
  assert(active.filter(h=>h.player===passer && h.kind==='strike').length<=1)

  // Different roster sizes can assign different takers after a whistle.
  const paths = replay.frames.map(f=>[f.players[i],f.players[j],f.boots[i],f.boots[j],f.ball])
  const length = exit ? Math.ceil(exit.time*TICK_HZ) : paths.length
  const check = { path:digest(paths.slice(0,length)), full:digest(paths), exit,
    order:digest(active.map(({ index,...h })=>h)) }
  if (count!==2) return check

  // A 20 Hz pose alone cannot restart a turn in progress. Check the
  // continuation using the trial's own motor state, outside the replay.
  if (panel==='cut' && mode==='run-body') {
    const gait = new Map(), strokes = new Map()
    let split
    const again = simulate({ ...options,motor:()=>make(gait,strokes) },{ from,before(state) {
      if (!split && Math.abs(gait.get(passer)?.rate)>1e-6 && strokes.has(passer))
        split = structuredClone({state,gait,strokes})
    }})
    assert.deepEqual(again,replay)
    assert(split)
    const tail = simulate({ ...options,motor:()=>make(split.gait,split.strokes) },{ from:split.state })
    assert.deepEqual(tail.frames,replay.frames.slice(split.state.tick))
    assert.deepEqual(tail.events,replay.events.slice(split.state.eventCount))
  }

  const heading = (approach+turn)*Math.PI/180
  const fx = cos(heading), fy = sin(heading)
  let closest = Infinity, beyond = -Infinity, reverseSpeed = 0
  for (const r of rows) {
    if (!r.start || (r.step+1)*DT>=(exit?.time??Infinity)) continue
    const p = r.players[i], boot = r.boots[i], ball = r.ball?.position
    if (ball) closest = Math.min(closest,Math.hypot(ball.x-boot.x,ball.y-boot.y))
    beyond = Math.max(beyond,(p.x-x)*fx+(p.y-y)*fy)
    reverseSpeed = Math.min(reverseSpeed,p.vx*fx+p.vy*fy)
  }
  const h = active[0], own = h?.player===passer
  const stats = { first:own ? h.kind : h ? 'other' : 'miss', time:h?.time,
    contacts:active.length,closest,beyond,reverseSpeed }
  if (own) {
    const p = rows[h.step].players[i], v = h.outgoing.velocity
    const angle = atan2(v.y,v.x)-heading
    if (panel==='cut') {
      // Use the facing checked by the solver. The requested turn and the
      // angle of the exiting ball are both different measurements.
      stats.normalDot = h.normal.x*cos(p.facing)+h.normal.y*sin(p.facing)
      stats.normalSpeed = h.normal.x*h.travel.x+h.normal.y*h.travel.y
    }
    Object.assign(stats,{ stage:phases[h.step],plant:h.plant,prepared:h.prepared,
      root:p.vx*fx+p.vy*fy,travel:magnitude(h.travel),used:magnitude(h.response),
      forward:h.response.x*fx+h.response.y*fy,mismatch:h.mismatch,gap:h.gap,
      exitSpeed:magnitude(v),angle:atan2(sin(angle),cos(angle))*180/Math.PI })
  }
  return { ...check,stats }
}

const records = []
for (const spec of starts()) {
  const { stats,full,...small } = exercise(spec,2)
  const large = exercise(spec,22)
  assert.deepEqual(exercise(spec,22,true),large)
  const { full:path,...comparable } = large
  assert.deepEqual(comparable,small)
  if (path!==full) assert(small.exit)
  records.push({ spec,...stats,...small,afterExitChanged:path!==full })
}
await mkdir('artifacts/contact',{recursive:true})
await writeFile('artifacts/contact/approaches-'+mode+'-'+panel+'.json',JSON.stringify(records)+'\n')
for (const [offset,group] of Object.entries(Object.groupBy(records,r=>r.spec.offset))) {
  const strikes = group.filter(r=>r.first==='strike')
  console.log(mode,panel,offset,group.length,'attempts',strikes.length,'strikes',
    group.filter(r=>r.first==='touch').length,'touches',group.filter(r=>r.first==='miss').length,'misses')
}
