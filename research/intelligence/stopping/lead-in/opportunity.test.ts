import assert from 'node:assert/strict'
import test from 'node:test'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { scanTimings } from '../../../../src/timing-traces.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { opportunities } from './opportunity.ts'

test('a late alternative needs an open decision, visible change and different physical outcomes', () => {
  for (const seed of [110000, 110017, 110033]) {
    for (const run of [0, 1, 2, 8]) {
      const reader = readPass(policy as Forecast)
      const { x, outcomes } = scanTimings(seed, run)
      const chosen = x.findIndex(row => reader.look(row).go)
      const result = opportunities(seed, run)
      for (const slot of [1, 2]) {
        const pending = chosen >= slot
        const motion = pending && run < 2 * slot
        const remaining = outcomes.slice(slot)
        assert.deepEqual(result[slot - 1], {
          pending, motion,
          reception: motion && remaining.some(r => r.received !== remaining[0].received),
          clean: motion && remaining.some(r => r.clean !== remaining[0].clean),
        })
      }
    }
  }
})
