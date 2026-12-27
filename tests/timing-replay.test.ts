import assert from 'node:assert/strict'
import test from 'node:test'
import { decisionTicks } from '../src/possession.ts'
import { rescoreTiming, timingTrial } from '../src/stopping.ts'

// Both scores depend on the defender's observed position. Waiting also
// gets the remaining time, so equal biases mean go at the last sighting.
function policy(go: number, wait: number) {
  return {
    w1: [[0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 1]], b1: [0, 0],
    w2: [[1, 0], [1, 1]], b2: [go, wait],
  }
}

test('rescoring keeps the play and refreshes every sighting through a late start or expiry', () => {
  for (const wait of [0, 1]) {
    const original = timingTrial(110007, policy(0, wait))
    const model = policy(2, 2 + wait)
    const replay = rescoreTiming(original, model)
    assert.equal(replay?.samples, original.samples)
    assert.deepEqual(replay, timingTrial(110007, model))
    assert.notDeepEqual(replay.decisions[0].scores, original.decisions[0].scores)
  }
})

test('a change at the final sighting invalidates the play even when both scores round to one', () => {
  const last = policy(39, 39)
  const expired = policy(39, 47)
  const go = timingTrial(110010, last)
  const wait = timingTrial(110010, expired)
  assert.equal(go.stop, decisionTicks.length - 1)
  assert.equal(wait.stop, decisionTicks.length)
  assert.equal(rescoreTiming(go, expired), undefined)
  assert.equal(rescoreTiming(wait, last), undefined)
})
