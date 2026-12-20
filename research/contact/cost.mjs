// Time the motor alone or the complete physics and replay loop. Keep setup,
// inspection and logging outside the clock. No graphics or model inference.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { motor } from '../../src/small-match/movement.ts'
import { approach,converge,drill,pressure,withRunners } from './drills.ts'
import { motorFor,runUp,withTravel } from './comparison.mjs'

const interval = Math.round(1/(DT*TICK_HZ))
const candidate = process.argv[2] ?? 'damped'
const quantile = (a,q)=>a.toSorted((a,b)=>a-b)[Math.ceil(a.length*q)-1]

if (['original','recoil','touching','turning','turn-step','run-line','run-rearm','run-body','run-step'].includes(candidate)) await timePlay(candidate)
else {
  assert(['damped','follow'].includes(candidate))
  for (const count of [1,3,6,22]) timeMovement(count)
}

function timeMovement(count) {
  const modes = { original:motorFor('original'), [candidate]:motorFor(candidate) }
  const d = withRunners(approach(),count)
  const trace = [], initial = structuredClone(d.players), record = motor()
  const steps = Math.round(d.seconds/DT)
  for (let step=0;step<steps;step++) {
    if (step%interval===0) trace.push(initial.map(p=>d.command(p,step*DT)))
    record(initial,trace.at(-1))
  }
  const calls = Array.from({length:steps},(_,i)=>trace[Math.floor(i/interval)])
  const create = () => ({ players:structuredClone(d.players), legs:new Map(), memory:new Map() })
  // Restore in mid-action, including the experimental motion state.
  for (const make of Object.values(modes)) {
    const s = create(), move = make(s.legs,s.memory)
    const split = calls.findIndex(row=>row[0].swing>0)+Math.round(.2/DT)
    for (const q of calls.slice(0,split)) move(s.players,q)
    const c = structuredClone(s), again = make(c.legs,c.memory)
    for (const q of calls.slice(split)) assert.deepEqual(move(s.players,q),again(c.players,q))
    assert.deepEqual(s,c)
  }
  const results = { original:[], [candidate]:[] }
  const passes = Math.ceil(110/count)
  for (let itr=-4;itr<20;itr++) {
    const order = Object.entries(modes)
    if (itr%2) order.reverse()
    for (const [name,make] of order) {
      const runs = Array.from({length:passes},create)
      const start = process.cpuUsage()
      for (const { players,legs,memory } of runs) {
        const drive = make(legs,memory)
        for (const q of calls) drive(players,q)
      }
      const { user,system } = process.cpuUsage(start)
      if (itr>=0) results[name].push((user+system)/(1000*passes*steps*DT))
      assert.deepEqual(runs.at(-1).players,initial)
    }
  }
  for (const [name,ms] of Object.entries(results)) {
    const median = quantile(ms,.5)
    console.log({ count,name,passes,msPerSecond:median,p95:quantile(ms,.95),usPerRunnerStep:median*1000*DT/count })
  }
}

// Install one arm per process before importing the engine. Neither arm uses
// the recorder. Include dispatch, simulated movement, contact and saved frames.
async function timePlay(mode) {
  const engine = ()=>import('../../src/small-match/engine.ts')
  const { withRecoil } = await import('./recoil.mjs')
  const { withBound } = await import('./rebound.mjs')
  const trial = mode.startsWith('run-')
  const { simulate } = trial ? await withTravel(engine) :
    mode==='touching' ? await withBound(engine,true) :
    mode==='recoil' ? await withRecoil(engine) : await engine()
  const stroke = trial && await runUp(mode)
  const turn = mode==='turning'||mode==='turn-step'
  const make = stroke ? ()=>stroke(new Map()) :
    turn ? await (await import('./turning.mjs')).turning(mode==='turn-step'?'step':'tick') : motor
  const pitch = process.argv.includes('--regulation') ? (await import('../../src/eleven/formation.ts')).regulation : null
  const count = 22, reps = 4
  const crowded = process.argv.includes('--crowded')
  const trials = crowded ? [
    ['drifting',converge({count:3,pace:2.94,drift:.275,spin:true,angle:.17,gap:.038,shift:0})],
    ['centred',converge({count:3,pace:.83,drift:0,spin:true,angle:0,gap:.038,shift:0})],
  ] : [['pass',approach()],['pressure',pressure(true,Infinity,0,3)]]
  if (!crowded && pitch && (mode==='original' || mode==='turn-step' || trial)) {
    // The ordinary 7 m/s exercise never asks for extra approach speed.
    const d = approach(), command = d.command
    d.command = (p,t)=>{
      const q = command(p,t)
      return q.swing ? { ...q,swing:12 } : q
    }
    trials.push(['power',d])
  }
  for (const [name,d] of trials) {
    const { options,from } = drill(withRunners(d,count),2)
    options.motor = make
    if (pitch) options.period = { players:structuredClone(from.players),pitch,homeDirection:1,
      score:[0,0],startTick:0,circle:pitch.circle,offside:!crowded,opening:0 }
    const example = simulate(options,{ from:structuredClone(from) })
    const samples = []
    for (let batch=-4;batch<20;batch++) {
      const trials = Array.from({length:reps},()=>({ from:structuredClone(from) }))
      let play
      const begin = process.cpuUsage()
      for (const input of trials) play = simulate(options,input)
      const { user,system } = process.cpuUsage(begin)
      if (batch>=0) samples.push((user+system)/(reps*d.seconds*1000))
      assert.deepEqual(play,example)
    }
    const median = quantile(samples,.50), p95 = quantile(samples,.95)
    const hits = example.events.filter(e=>e.kind==='strike'||e.kind==='touch')
    console.log(JSON.stringify({ mode,drill:name,count,seconds:d.seconds,reps,median,p95,
      usPerPlayerStep:median*1000*DT/count,impulses:hits.length,first:hits[0]?.time,
      replay:hash('sha256',JSON.stringify(example)),samples }))
  }
}
