// Offline opportunity counts. The controller is applied separately in confirm.ts.
import { writeFileSync, mkdirSync } from 'node:fs'
import { defenseFor, trainingRuns } from '../../../src/stopping.ts'
import { scanTimings } from '../../../src/timing-traces.ts'
import { rng } from '../../../src/random.ts'

const first = Number(process.argv[2])
const count = new Map([[200000,2000],[202000,2000],[204000,2000],[206000,2000],
                       [210000,2000],[220000,2000],[230000,800]]).get(first)
if (!count) throw new Error('Expected the first seed of a confirmation group')
const rows = []
for (let seed = first; seed < first + count; seed++) {
  const standard = first === 210000 ? [2,6,10,14][Math.floor(rng(seed ^ 0xbf486821)()*4)] : defenseFor(seed)
  for (const run of first === 230000 ? trainingRuns : [standard]) {
    const { x, outcomes } = scanTimings(seed,run,first === 220000)
    rows.push({ seed, run, x, outcomes })
  }
}
mkdirSync('artifacts/stopping/confirmation',{recursive:true})
writeFileSync('artifacts/stopping/confirmation/'+first+'.json',JSON.stringify(rows)+'\n')
console.log(first, rows.length, 'scenes')
