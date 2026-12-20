import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { finishPossession, recordPossession, type Sample } from '../../../src/possession.ts'
import { play } from './arena.ts'

test('a passive reader leaves all observations, impacts and controls unchanged', () => {
  for (const [seed, wait, run] of [[3000001,0,0],[3000002,8,12],[3000003,20,16]]) {
    const world = passStart(seed)
    const options = passOptions(wait, run)
    const trace: Sample[] = []
    let calls = 0
    const end = play(world, options, (seen,intent,tick) => {
      assert.equal(tick, calls++)
      seen.others[0].x = 100 // No access to the live player or recorded sighting.
      return intent
    }, trace)
    assert.deepEqual(trace, recordPossession(world, options))
    assert.deepEqual(end, finishPossession(world, options))
    assert.equal(calls, Math.ceil(end.touches[0].time * 20))
  }
})

test('swing changes the impulse without moving contact', () => {
  const start = passStart(3000004)
  const options = passOptions(0, 12)
  const neutral = finishPossession(start,options).touches[0]
  const faster = play(start,options,(_,intent) => ({ ...intent, swing:10 })).touches[0]
  assert.deepEqual({...faster, after:neutral.after}, neutral)
  assert.ok(faster.after > neutral.after)
  assert.throws(() => play(start,options,(_,i) => ({ ...i, swing:Infinity })), RangeError)
})
