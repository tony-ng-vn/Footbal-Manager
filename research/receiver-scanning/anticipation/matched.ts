import assert from 'node:assert/strict'
import { play, type Contact, type Outcome } from '../drill.ts'
import type { Attention } from '../attention.ts'
import { anticipate } from './receive.ts'
import { scenario, type Condition } from './scenarios.ts'

export type Arm = { gaze: (i: number) => Attention, original?: boolean, centred?: boolean }

// Give each arm a fresh controller and the same physical opening. A failed
// kick may never silently disappear from one arm's denominator.
export function matched<K extends string>(first: number, n: number, condition: Condition,
  arms: Record<K, Arm>, retainFor = .6, contact?: Contact) {
  const keys = Object.keys(arms) as K[]
  const results = {} as Record<K, Outcome[]>
  for (const key of keys) results[key] = []
  for (let i = 0; i < n; i++) {
    const s = scenario(first + i, condition)
    let kick
    for (const key of keys) {
      const arm = arms[key]
      const { outcome, events } = play(s, arm.gaze(i), {
        plan: arm.original ? undefined : anticipate(arm.centred ? { offset: 0 } : {}),
        retainFor, contact,
      })
      const strike = events.find(e => e.kind === 'strike')
      if (key === keys[0]) kick = strike
      else assert.deepEqual(strike, kick, 'Mismatched strike at ' + (first + i))
      results[key].push(outcome)
    }
  }
  return results
}
