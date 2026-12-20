// From the repository root, run node simulation-engine/run.ts
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { trainingRuns } from '../src/stopping.ts'
import { decisionTicks } from '../src/possession.ts'
import { batch, options, publish } from './batch.ts'

// Keep generated data in the ignored repository-level artifacts directory,
// even when invoked from the runner's own folder.
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const config = options()
async function collect(first: number, count: number) {
  const startTime = performance.now()
  const { rows, kicks, reused, workers } = await batch(first, count, false, config)
  const seconds = (performance.now() - startTime) / 1000
  const runs: Record<number, number> = {}
  for (const { runTicks } of rows) runs[runTicks] = (runs[runTicks] ?? 0) + 1
  const trials = count * decisionTicks.length
  const simulated = (count - reused) * decisionTicks.length
  const fixed = decisionTicks.map((_, j) => rows.filter(r => r.y[j]).length)
  const oracle = rows.filter(r => r.y.includes(1)).length
  const always = rows.filter(r => !r.y.includes(0)).length
  console.log(JSON.stringify({
    first, count, runs, trials, simulated, reusedRows: reused, workers, seconds,
    trialsPerSec: Math.round(simulated / seconds),
    peakMiB: process.resourceUsage().maxRSS / 1024, kicks, fixed, always, oracle,
    never: count - oracle, rescuedByWaiting: oracle - fixed[0],
    lostBySomeWait: fixed[0] - always,
  }))
  return rows
}

if (config.pilot) {
  await collect(100000, 400)
} else {
  const train = await collect(101000, 4000)
  const validation = await collect(110000, 800)
  publish('artifacts/stopping/data.json', JSON.stringify({ train, validation }) + '\n')
  if (config.matched) {
    const extra = await batch(101000, 4000, true, config)
    let i = 0
    const rows = train.flatMap(base => trainingRuns.map(runTicks => {
      const row = runTicks === base.runTicks ? base : extra.rows[i++]
      assert.equal(row.seed, base.seed)
      assert.equal(row.runTicks, runTicks)
      // A hidden commitment cannot affect the first observation.
      assert.deepEqual(row.x[0], base.x[0])
      return row
    }))
    assert.equal(i, extra.rows.length)
    publish('artifacts/stopping/matched.json', JSON.stringify({ train: rows, validation }) + '\n')
    console.log('Matched', rows.length, 'training rows. Reused the original 4000 plus',
      extra.reused, 'cached alternatives.')
  }
}
