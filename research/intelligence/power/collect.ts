// Give every kick the same opening and the same locked decision to start.
// The model only receives the two observations and elapsed time.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { hash } from 'node:crypto'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { presets } from '../../../src/physics/shot.ts'
import { rng } from '../../../src/random.ts'
import { defenseFor, timingInput, trainingRuns } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { play } from '../experiment-003/arena.ts'
import { publish } from '../../../simulation-engine/batch.ts'

const file = readFileSync('research/intelligence/stopping/results/policy.json')
assert.equal(hash('sha256',file),'875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125')
const policy:Forecast = JSON.parse(file.toString())
const speeds = [9,7.5,10.5]
assert.equal(speeds[0],presets['Ground pass'].speed)
const first = Number(process.argv[2])
const practice = [101000,102000,103000,104000].includes(first)
const count = practice ? 1000 : first===110000 ? 800 : 2000
assert.ok(practice || [110000,260000,262000,264000,266000,270000,280000].includes(first))

function trial(seed:number, run:number) {
  const start = passStart(seed,false,first===280000)
  const reader = readPass(policy)
  let opening:number[] = [], view:number[] = [], tick = -1
  const reference = finishPossession(start,{
    ...passOptions(0,run),
    shouldStart(seen) {
      view = timingInput(seen)
      const choice = reader.look(view)
      if (!choice.index) opening = view
      if (choice.go) tick = decisionTicks[choice.index]
      return choice.go
    },
  })
  assert.ok(tick>=0)
  const results = speeds.map((swingSpeed,i)=>{
    const end = i===0 ? reference :
      play(start,passOptions(tick,run),(_,intent)=>({...intent,swing:swingSpeed}))
    const o = outcome(end)
    assert.equal(o.kickTime,outcome(reference).kickTime)
    assert.deepEqual(end.touches[0]?.position,reference.touches[0]?.position)
    return [o.received,o.clean,o.intercepted,o.retained,o.loose].map(Number)
  })
  return {seed,run,opening,view,delay:tick/TICK_HZ,results}
}

const rows = []
for (let seed=first;seed<first+count;seed++) {
  const runs = practice ? trainingRuns : first===270000
    ? [1+2*Math.floor(rng(seed ^ 0xbf486821)()*8)] : [defenseFor(seed)]
  for (const run of runs) rows.push(trial(seed,run))
}
mkdirSync('artifacts/power',{recursive:true})
publish('artifacts/power/'+first+'.json',JSON.stringify({speeds,rows})+'\n')
console.log(first,rows.length,'plays at',speeds.length,'strengths')
