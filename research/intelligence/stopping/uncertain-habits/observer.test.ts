import assert from 'node:assert/strict'
import test from 'node:test'
import { belief } from '../opponent-history/belief.ts'
import { estimate, type Signal } from './observer.ts'

const calibration: [number, number] = [.87, .08]

// Sum the possible types directly, independently of the update calculation.
function expected(bits: Signal[]) {
  const prior = [.25, .5, .25], rates = [.2, .5, .8]
  let sum = 0, fast = 0
  for (const [i, rate] of rates.entries()) {
    const positive = rate * calibration[0] + (1 - rate) * calibration[1]
    let weight = prior[i]
    for (const bit of bits) {
      if (bit !== null) weight *= bit ? positive : 1 - positive
    }
    fast += weight * rate
    sum += weight
  }
  return fast / sum
}

test('both estimates match their definitions for every four-attempt history', () => {
  let group: Signal[][] = [[]]
  for (let i = 0; i < 4; i++) group = group.flatMap(past => [true, false, null].map(bit => [...past, bit]))
  for (const history of group) {
    const { mixed, half } = estimate(history, calibration)
    assert.ok(Math.abs(mixed - expected(history)) < 1e-12)
    assert.ok(Math.abs(half - (.5 + belief(history, calibration)) / 2) < 1e-12)
    assert.deepEqual(estimate([true, false, ...history], calibration), { mixed, half })
  }
})

test('missing looks consume memory and only repeated evidence separates the two rules', () => {
  assert.deepEqual(estimate([], calibration), { mixed: .5, half: .5 })
  assert.deepEqual(estimate([true, null, null, null, null], calibration), { mixed: .5, half: .5 })
  for (const bit of [true, false]) {
    const single = estimate([bit], calibration)
    assert.ok(Math.abs(single.mixed - single.half) < 1e-12)
  }
  const repeated = estimate([true, true, true], calibration)
  assert.ok(repeated.mixed > repeated.half)
  assert.deepEqual(estimate([true, true, true], [.3, .3]), { mixed: .5, half: .5 })
  assert.throws(() => estimate([true], [0, 0]))
})
