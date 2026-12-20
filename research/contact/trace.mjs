// Record a real action on both clocks. No edits to the shared replay.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { DT, MASS, RADIUS } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { recorder } from './recorder.mjs'
import { fitted,screen } from './reach.mjs'

const run = await recorder()
const { watch } = await import('../../src/small-match/index.ts')
const { makeBrain } = await import('../../src/small-match/player.ts')
const { support } = await import('../../src/small-match/team.ts')
const { motor } = await import('../../src/small-match/movement.ts')
const digest = object => hash('sha256',JSON.stringify(object))
const seed = Number(process.argv[2] ?? 42)
const eventIndex = Number(process.argv[3] ?? 95)
const reference = watch(seed)
const event = reference.events[eventIndex]
assert(event && ['strike','touch'].includes(event.kind),'Use a zero-based strike or touch index')
const { time,player } = event
const start = Math.max(0, Math.floor((time-.6)/DT)-1)
const end = Math.ceil((time+.6)/DT)
const legs = new Map()
const brain = makeBrain(support)
const options = { seed, motor:() => motor(legs), brains:[brain,brain] }
const { replay,hits,rows } = run({ options }, { keep:k=>k>=start && k<end, legs })
const physical = { ...reference,frames:reference.frames.map(({beliefs,...f})=>f) }
assert.equal(digest(physical),digest(replay),'Instrument changed the physical recording')
const order = replay.frames[0].players.map(p=>p.id)
const impact = hits.find(e=>e.eventIndex===eventIndex)
const i = impact.index
const decisions = reference.frames.slice(rows[0].commandTick,rows.at(-1).commandTick+1)
const window = hits.filter(h=>h.step>=start && h.step<end)
const angle = x => Math.atan2(Math.sin(x),Math.cos(x))
const velocity = (a,b) => ({ x:(b.x-a.x)/DT,y:(b.y-a.y)/DT })
const samples = rows.map(row => {
  const { step,commandTick } = row
  const intent = reference.frames[commandTick].intents[i]
  const p = row.players[i], prior = row.before[i]
  const boot = row.end?.[i], realised = row.boots?.[i]
  const travel = boot && velocity(row.start[i],boot)
  const v = row.ball?.velocity
  return { t:(step+1)*DT, step,commandTick, action:intent.action,
    x:p.x,y:p.y,vx:p.vx,vy:p.vy,facing:p.facing,turn:angle(p.facing-prior.facing)/DT,
    turnLeft:angle(intent.facing-p.facing), phase:row.raw[i].phase,plant:row.raw[i].plant,
    request:intent.swing, preparationSteps:row.preparation[i], prepared:row.raw[i].swing,
    recovering:row.spent?.includes(i), rawX:row.raw[i].x,rawY:row.raw[i].y,
    sweepX:boot?.x,sweepY:boot?.y,travelX:travel?.x,travelY:travel?.y,
    bootX:realised?.x,bootY:realised?.y,
    ballX:row.ball?.position.x,ballY:row.ball?.position.y,ballZ:row.ball?.position.z,
    ballVX:v?.x,ballVY:v?.y,ballVZ:v?.z,
    contacts:window.filter(h=>h.step===step).map(h=>h.eventIndex).join(' ') }
})
const fields = Object.keys(samples[0])
const csv = [fields,...samples.map(s=>fields.map(k=>s[k]))].map(r=>r.join(',')).join('\n')+'\n'
const full = {
  seed,eventIndex,player,order,referenceSHA256:digest(reference),replaySHA256:digest(replay),
  units:{ time:'s',position:'pitch metres, +x right, +y near sideline, +z up',
    ballPositionZ:'bottom clearance, point.z is equatorial height', radius:RADIUS,mass:MASS,
    velocity:'m/s',spin:'rad/s',angles:'radians from +x toward +y',turn:'rad/s',impulse:'N s on ball',
    gap:'signed planar separation in m, negative inside the effective disc',
    commandHz:TICK_HZ,motorHz:1/DT, step:'zero-based start, row and CSV time at end',
    index:'roster index',eventIndex:'zero-based in the original events, never sorted by player',
    plant:'motor support code, zero in flight, anatomical contact side unknown' },
  provenance:{ decisions:'watch, original private beliefs and commands at tick start',
    rows:'actual motor, sweep inputs before yield, inspected endpoint when available',
    hits:'read inside stepBall after impulse rounding, before recoil, original order',
    point:'derived from incident centre and solver normal, no measured anatomical landmark',
    travel:'derivative of the swept effective centre including any within-step recoil',
    locus:'moving nearest point on the circular boot, before impact, XY only',
    response:'velocity used by the solver, independent of outgoing ball speed' },
  estimates:{ reference:fitted(),geometry:screen(rows,impact) },
  decisions,rows,hits:window,allImpulses:hits,
}
const path = 'artifacts/contact/trace-'+seed+'-'+eventIndex
await mkdir('artifacts/contact',{recursive:true})
await writeFile(path+'.json',JSON.stringify(full)+'\n')
await writeFile(path+'.csv',csv)
console.log({ path,seed,eventIndex,player,time,rows:rows.length,impulses:hits.length,
  referenceSHA256:full.referenceSHA256,replaySHA256:full.replaySHA256 })
console.table(window.map(h=>({ event:h.eventIndex, t:h.time, player:h.player, action:h.action,
  request:reference.frames[Math.floor(h.step/Math.round(1/(DT*TICK_HZ)))].intents[h.index].swing,
  prepared:h.prepared,travel:Math.hypot(h.travel.x,h.travel.y),
  response:Math.hypot(h.response.x,h.response.y),normalDifference:h.normalMismatch })))
