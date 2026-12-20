// Time movement alone. Keep setup, decision recording, rendering and logging
// outside the clock. Alternate which motor runs first to limit warm-up bias.
import assert from 'node:assert/strict'
import { DT } from '../../src/physics/types.ts'
import { TICK_HZ } from '../../src/types.ts'
import { motor } from '../../src/small-match/movement.ts'
import { approach,withRunners } from './drills.ts'
import { motorFor } from './comparison.mjs'

const interval = Math.round(1/(DT*TICK_HZ))
const candidate = process.argv[2] ?? 'damped'
assert(['damped','follow'].includes(candidate))
const modes = { original:motorFor('original'), [candidate]:motorFor(candidate) }
const quantile = (a,q)=>a.toSorted((a,b)=>a-b)[Math.ceil(a.length*q)-1]

for (const count of [1,3,6,22]) {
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
