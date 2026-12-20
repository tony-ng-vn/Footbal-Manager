import assert from 'node:assert/strict'
import test from 'node:test'
import { passInput, sightInput } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession } from '../../../../src/possession.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { opening } from './opening.ts'

test('sights contain only the signed pass frame at -200, -100 and 0 ms', () => {
  const seed = 74000001
  const full = opening(seed)
  assert.deepEqual(full, opening(seed, 4))
  assert.ok(full.sights[0][3] < 0)
  for (const prior of [0, 1, 2, 3, 4]) {
    const { world, sights } = opening(seed, prior)
    // Different instructions after release must not change the release view.
    const options = passOptions(6, prior === 4 ? 12 : prior)
    const reference = recordPossession(passStart(seed), options)
    assert.deepEqual(sights, [0, 2, 4].map(t =>
      sightInput(reference[t].decisions.find(d => d.seen.self.id === options.passerId)!.seen)))
    assert.deepEqual(sights[2], passInput(world))
    assert.deepEqual(sights[0], full.sights[0])
    if (prior >= 2) assert.deepEqual(sights[1], full.sights[1])
    if (prior < 4) assert.notDeepEqual(sights[2], full.sights[2])
  }
  for (const invalid of [-1, 1.5, 5, NaN]) assert.throws(() => opening(seed, invalid), RangeError)
})

test('release preserves motion, decisions and contacts through every shared frame', () => {
  for (const [seed, prior, remaining, wait] of [
    [74000000, 4, 5, 8], // Coast through release, then turn to screen.
    [110000, 2, 0, 3], // Already screening at release.
    [110001, 0, 0, 0], // Start immediately.
    [74000004, 4, 8, 16], // A control threshold can end the original run first.
  ]) {
    const reference = recordPossession(passStart(seed), passOptions(4 + wait, prior + remaining)).slice(4)
    const { world } = opening(seed, prior)
    const replay = recordPossession(world, passOptions(wait, remaining))
    const defender = (i: number) => replay[i].decisions.find(d => d.seen.self.id === 'away-3')!
    if (remaining) assert.equal(defender(remaining - 1).intent.action, 'run')
    assert.equal(defender(remaining).intent.action, 'screen')
    if (!wait) assert.equal(replay[0].decisions.find(d => d.seen.self.id === 'home-8')!.intent.action, 'pass')

    // Shifting the clock changes the deadline and can change rounding at
    // the simulator's 0.2 s control threshold. Compare the common interval.
    const shared = Math.min(reference.length, replay.length)
    for (let i = 0; i < shared; i++) {
      const before = reference[i]
      const after = replay[i]
      assert.deepEqual(after.frame, { ...before.frame, tick: before.frame.tick - 4 })
      assert.deepEqual(after.ball, before.ball)
      assert.deepEqual(after.decisions, before.decisions)
      assert.equal(after.touches.length, before.touches.length)
    }
    const last = reference[shared - 1]
    assert.ok(last.touches.length > 0)
    for (const [i, { time, ...touch }] of last.touches.entries()) {
      const { time: relative, ...actual } = replay[shared - 1].touches[i]
      assert.ok(Math.abs(time - relative - 4 / TICK_HZ) < 1e-12)
      assert.deepEqual(actual, touch)
    }
  }
})
