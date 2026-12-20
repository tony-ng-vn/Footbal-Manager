import assert from 'node:assert/strict'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { passOptions } from '../../../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks, finishPossession, type Sample, type World } from '../../../src/possession.ts'
import { timingInput } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import policy from './results/policy.json' with { type: 'json' }

function score(end: Sample, slot: number) {
  const { received, clean, kickTime } = outcome(end)
  const quick = received && kickTime !== null && end.frame.tick / TICK_HZ <= kickTime + 2
  return [slot, received, clean, quick] as const
}

// Choices and scores use the study's time grid. The live reader always looks every 100 ms.
export function playOpening(world: World, ticks: number, selected: Record<string, number>, intervalMs: 50 | 100) {
  const stride = intervalMs * TICK_HZ / 1000
  const wait = 100 / intervalMs
  // Negative run lengths describe a screen already in progress at release.
  const options = passOptions(0, Math.max(0, ticks))
  const reader = readPass(policy as Forecast)
  let start: number | undefined
  const live = finishPossession(world, { ...options, shouldStart(seen) {
    const { index, go } = reader.look(timingInput(seen))
    if (go) start = decisionTicks[index] / stride
    return go
  } })
  assert(start !== undefined, 'The live reader did not choose a start')

  const slots = [...new Set([0, wait, ...Object.values(selected)])].sort((a, b) => a - b)
  const { ends } = compareApproaches(world, options, slots.map(i => i * stride))
  assert.equal(ends.length, slots.length)
  const match = slots.indexOf(start)
  if (match >= 0) assert.deepEqual(live, ends[match])
  const results = new Map(slots.map((slot, i) => [slot, score(ends[i], slot)]))
  return { ticks, immediate: results.get(0), wait: results.get(wait), forecast: score(live, start),
    ...Object.fromEntries(Object.entries(selected).map(([name, slot]) => [name, results.get(slot)])) }
}
