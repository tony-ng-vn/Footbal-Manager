// Change what the existing timing reader observes, leaving every action slot available.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, type Observation } from '../../../src/possession.ts'
import { timingInput } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'

const bytes = readFileSync(new URL('../stopping/results/policy.json', import.meta.url))
assert.equal(hash('sha256', bytes), '875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125')
const policy: Forecast = JSON.parse(bytes.toString())

type Look = (x: number[]) => { index: number, start: number }

export function attention(look: Look, every: number, stale = false) {
  if (!Number.isInteger(every) || every < 1) throw new RangeError('Expected a positive observation interval')
  let elapsed = 0, looks = 0, opening = -1, plan = -1, slot = -1
  let last: number[]
  return {
    shouldStart(seen: Observation) {
      const fresh = elapsed % every === 0
      if (fresh) {
        last = timingInput(seen)
        looks++
      }
      // The frozen reader advances its clock once per call. Repeating the
      // last input adds zero speed change. Ignore blind updates unless
      // deliberately testing the cost of treating a stale sighting as fresh.
      const view = look(last)
      assert.equal(view.index, elapsed)
      elapsed++
      if (view.index === 0) opening = view.start
      if (fresh || stale) plan = view.start
      if (view.index === plan) slot = view.index
      return slot >= 0
    },
    get looks() { return looks },
    get opening() { return opening },
    get slot() { return slot },
  }
}

export function play(seed: number, runTicks: number) {
  const start = passStart(seed)
  const results = new Map<number, ReturnType<typeof outcome>>()
  function watch(every: number, stale = false) {
    const reader = attention(readPass(policy).look, every, stale)
    const end = finishPossession(start, { ...passOptions(0, runTicks), shouldStart: reader.shouldStart })
    const { slot, opening, looks } = reader
    assert.ok(slot >= 0 && opening >= 0)
    const result = outcome(end)
    if (results.has(slot)) assert.deepEqual(result, results.get(slot))
    results.set(slot, result)
    return { slot, opening, looks, result }
  }
  function fixed(slot: number, looks = 0) {
    // Reuse the outcome if a live reader already started at this exact time.
    const result = results.get(slot) ?? outcome(finishPossession(start, passOptions(decisionTicks[slot], runTicks)))
    results.set(slot, result)
    return { slot, looks, result }
  }

  const full = watch(1)
  // All three readers get the identical opening sighting. A decision to
  // start immediately leaves no later sightings for the cadence to change.
  const sparse = full.opening === 0 ? full : watch(2)
  const stale = full.opening === 0 ? full : watch(2, true)
  assert.equal(full.opening, sparse.opening)
  assert.equal(full.opening, stale.opening)
  return { seed, runTicks, now: fixed(0), wait: fixed(1), opening: fixed(full.opening, 1), full, sparse, stale }
}
