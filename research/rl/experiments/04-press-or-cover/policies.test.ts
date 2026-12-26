import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seeds } from '../../core/seeds.ts'
import { experiment, measure } from './windows.ts'

test('a duplicate policy runs once per window and span with independent output rows', () => {
  const [seed] = seeds(experiment, 'demo', 1)
  let calls = 0
  const choose = () => { calls++; return true }
  const [single] = measure(seed, 'usual', { round: choose }, [5, 1])
  const expected = calls
  assert.ok(expected > 0)
  calls = 0
  const [both] = measure(seed, 'usual', { round: choose, final: choose, chase: () => false }, [5, 1])
  assert.equal(calls, expected)
  for (const [i, window] of both.windows.entries()) {
    assert.deepEqual(window.count, single.windows[i].count)
    for (const span of [1, 5]) {
      const final = window.arms['final@' + span]
      assert.deepEqual(final, single.windows[i].arms['round@' + span])
      assert.notEqual(final, window.arms['round@' + span])
      assert.deepEqual(window.arms['chase@' + span], window.src)
    }
  }
})
