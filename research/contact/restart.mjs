// Full-size, controlled restart, with and without an opponent withdrawing.
// No assumption about a referee variant. Compare the ordered outputs.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { TICK_HZ } from '../../src/types.ts'
import { OFFSET } from '../../src/possession.ts'
import { contactDistance } from '../../src/small-match/model.ts'
import * as engine from '../../src/small-match/engine.ts'
import { motor } from '../../src/small-match/movement.ts'
import { request,runner,rolling,drill,contest,withRunners } from './drills.ts'
import { full,goalTrial } from './goal.mjs'

const close = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const hit = e=>e.kind==='touch'||e.kind==='strike'

function restart({ count,end,team,leave,pitch,reverse = false }) {
  const spot = { x:end*(full.length/2-3),y:0 }, angle = end>0 ? Math.PI : 0
  const at = distance => ({ x:spot.x-end*distance,y:0 })
  const kicker = runner(at(-1.5).x,0,angle,0,team,1)
  const marker = runner(at(OFFSET+contactDistance+.001).x,0,angle+Math.PI,0,1-team,7)
  const opening = withRunners({ players:[kicker,marker],ball:rolling(spot.x,spot.y),seconds:7,
    command(p,t) {
      if (p.id===marker.id) return t<leave ? request(marker,marker.facing) : request(at(19),angle)
      return request(kicker,angle)
    },
  },count)
  if (reverse) opening.players.reverse()
  const { options,from } = drill(opening)
  delete from.last
  from.pending = { kind:'goal-kick',team,spot }
  options.period = { pitch,circle:9.15,homeDirection:team?end:-end,opening:team,
    players:opening.players,score:[0,0],startTick:0 }
  const base = options.brains[0]
  const brain = () => {
    const other = base()
    return sight => {
      if (sight.self.id!==kicker.id) return other(sight)
      const release = sight.restart && !sight.restart.waiting
      return release ? request(at(-.48),angle,7) : request(kicker,angle)
    }
  }
  options.brains = [brain,brain]
  const { replay,restored } = branch(options,from,[5,21,54,80])
  const j = replay.frames[0].players.findIndex(p=>p.id===marker.id)
  const first = replay.events.find(hit)
  const pending = replay.frames.filter(f=>f.restart?.kind==='goal-kick')
  const nearest = Math.min(...pending.map(f=>close(f.boots[j],spot)-contactDistance))
  assert(pending.every(f=>close(f.ball,spot)===0 && f.ball.z===0))
  const clear = pending.find(f=>!f.restart.waiting)?.tick
  return { first:first?.time,actor:first?.player,waiting:pending.filter(f=>f.restart.waiting).length,clear,
    nearest,restored,events:replay.events,path:replay.frames.map(f=>f.ball) }
}

// Save physical state AND leg memory. The fixed commands are stateless.
function branch(options,from,ticks) {
  const legs = new Map(), saved = []
  const play = (state,legs,before) => {
    const seen = []
    const brain = () => {
      const next = options.brains[0]()
      return sight => {
        if (sight.justTouched) seen.push([sight.tick,sight.self.id])
        return next(sight)
      }
    }
    const result = engine.simulate({ ...options,brains:[brain,brain],motor:()=>motor(legs) },{ from:state,before })
    return { result,seen }
  }
  const { result:replay,seen } = play(from,legs,state=>{
    if (ticks.includes(state.tick)) saved.push(structuredClone({ state,legs }))
  })
  for (const { state,legs } of saved) {
    const { result:other,seen:again } = play(state,legs)
    assert.deepEqual(other.frames,replay.frames.slice(state.tick))
    assert.deepEqual(other.events,replay.events.slice(state.eventCount))
    assert.deepEqual(again,seen.filter(([k])=>k>=state.tick))
  }
  return { replay,restored:saved.length,seen }
}

function recent(count,reverse,pitch) {
  const opening = withRunners(contest(),count)
  opening.seconds = 1
  if (reverse) opening.players.reverse()
  const { options,from } = drill(opening)
  if (pitch) options.period = { pitch,homeDirection:1,circle:pitch.circle,opening:0,
    players:opening.players,score:[0,0],startTick:0 }
  const { replay,restored,seen } = branch(options,from,[9,10,14,17])
  const contacts = replay.events.filter(hit)
  const tick = Math.ceil(contacts.at(-1).time*TICK_HZ)
  assert(seen.every(([k,id])=>contacts.some(c=>c.player===id && k/TICK_HZ>=c.time && k/TICK_HZ-c.time<.35)))
  return { contacts,restored,tick,recent:[...new Set(seen.filter(([k])=>k===tick).map(([,id])=>id))].sort() }
}

// Replay the wide goal drill. Change only the opponents' commands once
// the referee places the ball. Do not instruct the taker when to kick.
async function wide(pitch,count,withdraw) {
  const { squadBrain } = await import('../../src/eleven/decisions.ts')
  const { possession } = await import('../../src/eleven/coaching.ts')
  const { options,from } = goalTrial({ pitch,count,approach:28,seconds:10 })
  if (withdraw) options.brains = options.brains.map((plan,team)=>{
    const opponent = squadBrain(team,options.period.homeDirection,pitch,possession,new Map())
    return () => {
      const fixed = plan(), clear = opponent()
      return sight => sight.restart && sight.restart.team!==team ? clear(sight) : fixed(sight)
    }
  })
  const replay = engine.simulate(options,{from})
  const dead = replay.events.find(e=>e.kind==='restart')
  const first = replay.events.find(e=>hit(e) && e.time>=dead.time)
  const waiting = replay.frames.filter(f=>f.restart?.waiting).length
  return { count,withdraw,dead,first,waiting }
}

if ('stream' in engine) {
  const { regulation } = await import('../../src/eleven/formation.ts')
  const pitch = process.argv.includes('--unmarked') ? full : regulation
  console.log('Box marked', 'boxDepth' in pitch)
  const report = []
  for (const count of [2,22]) {
    if ('boxDepth' in pitch) {
      const hold = await wide(pitch,count,false), leave = await wide(pitch,count,true)
      assert.deepEqual(hold.dead,leave.dead)
      console.log('wide',count,hold.dead.time,hold.first?.time,leave.first?.time,leave.waiting)
      report.push(hold,leave)
    }
    const a = recent(count,false), b = recent(count,true)
    assert.deepEqual(a,b)
    const period = recent(count,false,pitch)
    assert.deepEqual(period,recent(count,true,pitch))
    assert.deepEqual(a.contacts,period.contacts)
    console.log('contest',count,a.contacts.length,a.tick,a.recent,period.recent)
    report.push({count,...a,period})
    for (const leave of [Infinity,1,0]) {
      for (const [end,team] of [[1,0],[-1,0],[1,1],[-1,1]]) {
        const args = { count,end,team,leave }
        const first = restart({...args,pitch})
        const reversed = restart({...args,pitch,reverse:true})
        const disagreement = first.events.findIndex((e,j)=>JSON.stringify(e)!==JSON.stringify(reversed.events[j]))
        const delta = Math.max(...first.path.map((p,j)=>close(p,reversed.path[j])))
        const identical = JSON.stringify(first)===JSON.stringify(reversed)
        if (!identical) {
          console.log('ORDER',count,end,team,leave,disagreement,first.events[disagreement]?.time,delta)
          process.exitCode = 1
        }
        const { path,...details } = first
        report.push({ ...args,leave:Number.isFinite(leave)?leave:null,...details,
          identical,disagreement,delta,reversed:identical?undefined:reversed.events })
        if (end===1 && team===0) console.log(count,leave,first.waiting,first.first,first.nearest,first.actor)
      }
    }
  }
  await mkdir('artifacts/contact',{recursive:true})
  await writeFile('artifacts/contact/restarts.json',JSON.stringify(report)+'\n')
} else console.log('Use the full-pitch export in research/contact/eleven.md.')
