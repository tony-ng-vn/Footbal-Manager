// Offline paired outcomes after selection. Each run shares its opening,
// opponent response and deadline across every controller and counterfactual.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { passStart, passOptions } from '../../../src/pass-scenarios.ts'
import { timings } from '../../../src/pass-model.ts'
import { trainingRuns, defenseFor, timingInput } from '../../../src/stopping.ts'
import { scanTimings, outcome } from '../../../src/timing-traces.ts'
import { rng } from '../../../src/random.ts'
import { decide, delay, type Frozen, type Model } from './policies.ts'

const samples = {
  validation: [110000,800], primary: [120000,2000], intermediate: [130000,1600],
  long: [140000,1000], matched: [150000,800],
} as const
const group = process.argv[2] as keyof typeof samples
assert(Object.hasOwn(samples,group), 'Expected ' + Object.keys(samples).join('|'))
const read = (name:string) => JSON.parse(readFileSync('artifacts/stopping/' + name + '.json','utf8'))
const { models } = read('frozen') as Frozen
const { followup } = read('challengers') as Record<string, Model>
const [first, count] = samples[group]
const long = group === 'long'

function row(seed:number,runTicks:number) {
  const start = passStart(seed, false, long)
  const trace = scanTimings(seed,runTicks,long)
  const legacy = outcome(finishPossession(start,passOptions(timings[1],runTicks)))
  // Check replay equivalence in the physical world for both types of network.
  // These callbacks use no counterfactual outcomes or unreached sightings.
  for (const net of [models.repeated, followup]) {
    let i = 0, stop = decisionTicks.length
    const actual = finishPossession(start,{
      ...passOptions(0,runTicks),
      shouldStart(seen) {
        const go = delay(net,timingInput(seen),i) === 0
        if (go) stop = i
        i++
        return go
      },
    })
    assert.equal(stop, decide(net,trace.x), 'Decision mismatch on ' + seed)
    assert.deepEqual(outcome(actual), trace.outcomes[stop] ?? trace.expired, 'Outcome mismatch on ' + seed)
  }
  return { seed,runTicks,...trace,legacy }
}
export type Row = ReturnType<typeof row>
const start = performance.now()
const rows = []
for (let seed = first; seed < first + count; seed++) {
  if (group === 'matched') {
    for (const runTicks of trainingRuns) rows.push(row(seed,runTicks))
  } else {
    const run = group === 'intermediate' ? [2,6,10,14][Math.floor(rng(seed ^ 0xbf486821)() * 4)] : defenseFor(seed)
    rows.push(row(seed,run))
  }
}
mkdirSync('artifacts/stopping/field',{recursive:true})
writeFileSync('artifacts/stopping/field/' + group + '.json', JSON.stringify(rows) + '\n')
console.log(group,rows.length,'trials,',2 * rows.length,'physical parity checks,',
  ((performance.now()-start)/1000).toFixed(1),'s')
