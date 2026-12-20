// From the repository root: node research/intelligence/stopping/collect.ts pilot|collect
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { defenseFor, timingInput } from '../../../src/stopping.ts'
import { TICK_HZ } from '../../../src/types.ts'

function collect(first: number, count: number) {
  const startTime = performance.now()
  const runs: Record<number, number> = {}
  let kicks = 0
  const rows = Array.from({ length: count }, (_, i) => {
    const seed = first + i
    const runTicks = defenseFor(seed)
    runs[runTicks] = (runs[runTicks] ?? 0) + 1
    const start = passStart(seed)
    // Observe the common prefix of all starts that have kept waiting.
    // The defender's commitment is metadata only, never part of the inputs.
    const x: number[][] = []
    const hold = finishPossession(start, {
      ...passOptions(0, runTicks),
      shouldStart(seen) {
        x.push(timingInput(seen))
        return false
      },
    })
    assert.equal(x.length, decisionTicks.length, 'incomplete trace at ' + seed)
    assert(x.every(v => v.length === 6 && v.every(Number.isFinite)), 'bad input at ' + seed)
    assert(!hold.touches.length || hold.touches[0].time >= decisionTicks.at(-1)! / TICK_HZ,
      'contact before deadline at ' + seed)

    // Restart the same world at t=0 for every counterfactual, with the same
    // possession deadline. No state or sightings from these runs enter x.
    const y = decisionTicks.map(tick => {
      const { touches, control } = finishPossession(start, passOptions(tick, runTicks))
      const pass = touches[0]?.player === 'home-8' && touches[0].action === 'pass'
      kicks += Number(pass)
      return Number(pass && control === 'home-7')
    })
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
