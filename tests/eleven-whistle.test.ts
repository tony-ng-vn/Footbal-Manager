import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { match, reference } from '../src/eleven/match.ts'

test('a coach adjustment on the whistle is logged exactly once on the shared clock', () => {
  // Find the first adjustment in the opening five minutes, then put
  // halftime on that tick. Coaching has no scheduled adjustment time.
  const config = reference()
  for (const sample of match(config, { seconds: 300 })) {
    if (!sample.changes.length) continue
    const tick = sample.frame.tick
    config.halfSeconds = tick / TICK_HZ
    for (const seconds of [config.halfSeconds, config.halfSeconds + .1]) {
      const reported = []
      for (const s of match(config, { seconds })) reported.push(...s.changes)
      assert.deepEqual(reported, sample.changes)
    }
    return
  }
  assert.fail('The probe needs a live coaching change.')
})
