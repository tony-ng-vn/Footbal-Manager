// Reuse the offline stroke on a regulation pitch. Withdraw a request and
// try again on the same approaching ball. All commands are open loop.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { TICK_HZ } from '../../src/types.ts'
import { DT } from '../../src/physics/types.ts'
import { regulation as pitch } from '../../src/eleven/formation.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import { drill, request, runner, rolling, withRunners } from './drills.ts'
import { comparison } from './comparison.mjs'
import { approach } from './runup.mjs'
import { limits, stroke } from './stroke.mjs'

const { run,make } = await comparison('run-rearm')
const digest = v=>hash('sha256',JSON.stringify(v))
const magnitude = v=>Math.hypot(v.x,v.y,v.z??0)
// Stress test using the passive ankle return rate in this pitch build.
// The draw and the active extension keep their original speed limits.
const slow = { ...approach('run-rearm'), returnSpeed:.65 }

function exercise({ pace, distance, angle, roll, stop, again, side },count,slowReturn) {
  const p = runner(0,0,angle,pace)
  const d = withRunners({ players:[p], ball:rolling(distance,side,roll), seconds:1.6,
    command(_,t) {
      const tick = Math.round(t*TICK_HZ)
      return request({ x:.32,y:0 },0,tick<stop ? 6.2 : tick>=again ? 5.8 : 0)
    },
  },count)
  const input = drill(d,2)
  input.options.period = { pitch,homeDirection:1,circle:pitch.circle,
    players:structuredClone(d.players),opening:0,startTick:0,score:[0,0] }
  const legs = new Map(), states = new Map(), samples = [], drives = []
  input.options.motor = ()=>{
    const move = slowReturn ? stroke(legs,'damped',states,limits.end,slow) : make(legs,states)
    return (players,intents,...args)=>{
      const boots = move(players,intents,...args)
      const stage = states.get(p.id)?.stage
      if (stage==='drive' && samples.at(-1)?.stage!=='drive') drives.push(samples.length)
      samples.push({ stage, request:intents[0].swing, boot:boots[0] })
      return boots
    }
  }
  const { hits,replay,rows } = run(input,{ legs })
  assert(hits.every(h=>h.player===p.id && h.mismatch===0))
  if (side===.45) assert.equal(hits.length,0)
  const second = drives.find(i=>i*DT>=again/TICK_HZ)
  const contacts = hits.map(h=>({ event:h.eventIndex,t:h.time,step:h.step,
    request:samples[h.step].request,stage:samples[h.step].stage,kind:h.kind,plant:h.plant,
    gap:h.gap,travel:magnitude(h.travel),exit:magnitude(h.outgoing.velocity),impulse:magnitude(h.impulse) }))
  const strike = contacts.find(h=>second!==undefined && h.step>=second && h.kind==='strike')
  // Endpoints measure clearance on misses. Only the sweep can declare a hit.
  const gaps = rows.map(r=>Math.hypot(r.ball.position.x-r.boots[0].x,r.ball.position.y-r.boots[0].y)-contactDistance)
  return { drives,second,secondHit:strike?.t,minGap:Math.min(...gaps),
    afterDrive:second===undefined ? undefined : Math.min(...gaps.slice(second)),contacts,
    movement:digest(samples),trajectory:digest(rows.map(r=>r.ball)),order:digest(hits),events:digest(replay.events) }
}

let j = 0
for (const [pace,distance,angle] of [[.85,1.025,.075],[2.1,1.16,-.09],[3.15,1.32,.1]]) {
  for (const roll of [-.75,-.24]) for (const stop of [2,3,4]) for (const again of [7,13]) {
    const paths = {}
    for (const side of [0,-.135,.45]) {
      const spec = { pace,distance,stop,again,side,roll,angle }
      const result = {}
      for (const key of ['baseline','slower']) {
        const trial = key==='slower'
        const a = exercise(spec,1,trial)
        assert.deepEqual(exercise(spec,22,trial),a)
        if (!side) paths[key] = a.movement
        else assert.equal(a.movement,paths[key])
        result[key] = a
      }
      console.log(JSON.stringify({ j:j++,spec,...result }))
    }
  }
}
