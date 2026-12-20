// Offline practice only. The policy module has no dependency on this file.
import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession, observe } from '../../../../src/possession.ts'
import { timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { publish } from '../../../../simulation-engine/batch.ts'
import { play } from '../arena.ts'
import { projection } from '../competition/policy.ts'
import { commands, cue, menu, track } from './commands.ts'

function example(seed:number) {
  const start = passStart(seed)
  const first = observe(start,start.players[0],false)
  const x = timingInput(first)
  const change = track(first)
  const rows = trainingRuns.map(run => {
    const options = passOptions(0,run)
    const evidence:number[] = []
    const y = menu.flatMap(a => menu.map(b => {
      const end = play(start, options, commands((seen,t) => {
        // Until first contact, turning or changing swing cannot affect this
        // observation unless players collide. Verify the shared prefix.
        if (t >= cue) {
          const bin = change(seen)
          if (evidence[t - cue] !== undefined) assert.equal(bin,evidence[t - cue])
          if (a === 0 && b === 0) evidence.push(bin)
        }
        return t < cue ? a : b
      }))
      const o = outcome(end)
      if (a === 0 && b === 0) assert.deepEqual(o,outcome(finishPossession(start,options)))
      return +o.received + +o.clean
    }))
    return { y, evidence }
  })
  return { seed, x:[...x,projection(x)], rows }
}

const groups = { pilot:[3500200,20], train:[3510000,4000], valid:[3520000,1000] }
const name = process.argv[2] as keyof typeof groups
assert.ok(Object.hasOwn(groups,name),'Choose pilot, train or valid')
const [first,count] = groups[name]
const t = performance.now()
const data = Array.from({length:count},(_,i) => example(first+i))
publish('artifacts/experiment-003/' + name + '.json',JSON.stringify(data) + '\n')
console.log({name,first,count, trials:count * trainingRuns.length * (menu.length ** 2 + 1),
  seconds:(performance.now()-t)/1000, peakKiB:process.resourceUsage().maxRSS})
