// From the repository root: node research/intelligence/stopping/collect.ts pilot|collect
import { mkdirSync, writeFileSync } from 'node:fs'
import { decisionTicks } from '../../../src/possession.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { scanTimings } from '../../../src/timing-traces.ts'

function collect(first: number, count: number) {
  const startTime = performance.now()
  const runs: Record<number, number> = {}
  let kicks = 0
  const rows = Array.from({ length: count }, (_, i) => {
    const seed = first + i
    const runTicks = defenseFor(seed)
    runs[runTicks] = (runs[runTicks] ?? 0) + 1
    const { x, y, outcomes } = scanTimings(seed, runTicks)
    kicks += outcomes.filter(o => o.kickTime !== null).length
    return { seed, runTicks, x, y }
  })

  const seconds = (performance.now() - startTime) / 1000
  const trials = count * (decisionTicks.length + 1)
  const fixed = decisionTicks.map((_, j) => rows.filter(r => r.y[j]).length)
  const oracle = rows.filter(r => r.y.includes(1)).length
  const always = rows.filter(r => !r.y.includes(0)).length
  console.log(JSON.stringify({
    first, count, runs, trials, seconds, trialsPerSec: Math.round(trials / seconds),
    peakMiB: process.resourceUsage().maxRSS / 1024, kicks, fixed, always, oracle,
    never: count - oracle, rescuedByWaiting: oracle - fixed[0],
    lostBySomeWait: fixed[0] - always,
  }))
  return rows
}

if (process.argv[2] === 'pilot') {
  collect(100000, 400)
} else if (process.argv[2] === 'collect') {
  const train = collect(101000, 4000)
  const validation = collect(110000, 800)
  mkdirSync('artifacts/stopping', { recursive: true })
  writeFileSync('artifacts/stopping/data.json', JSON.stringify({ train, validation }) + '\n')
} else {
  throw new Error('Expected pilot or collect')
}
