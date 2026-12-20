import assert from 'node:assert/strict'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, type Observation } from '../../../src/possession.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'

export function intermediateFor(seed: number) {
  return defenseFor(seed, [2, 6, 10, 14])
}

// Share outcomes only within one opening, response and physical action.
// A live controller always runs to its own commitment without seeing the cache.
export function pairedTrial(seed: number, runTicks: number) {
  const start = passStart(seed)
  const results = new Map<number, ReturnType<typeof outcome>>()
  function live(go: (seen: Observation, index: number) => boolean) {
    let index = 0, slot: number = decisionTicks.length
    const result = outcome(finishPossession(start, { ...passOptions(0, runTicks), shouldStart(seen) {
      const i = index++
      if (!go(seen, i)) return false
      slot = i
      return true
    }}))
    if (results.has(slot)) assert.deepEqual(result, results.get(slot))
    results.set(slot, Object.freeze(result))
    return { slot, result }
  }
  function fixed(slot: number) {
    if (decisionTicks[slot] === undefined) throw new RangeError('Expected a legal start slot')
    const result = results.get(slot) ?? outcome(finishPossession(start, passOptions(decisionTicks[slot], runTicks)))
    results.set(slot, Object.freeze(result))
    return { slot, result }
  }
  return { live, fixed }
}
