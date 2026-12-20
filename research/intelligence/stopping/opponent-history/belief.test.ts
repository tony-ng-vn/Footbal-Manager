import assert from 'node:assert/strict'
import test from 'node:test'
import { belief, likelihood, plan } from './belief.ts'

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12)
const flat = () => Array.from({ length: 11 }, () => [0, 0, 0, 0, 0])

test('smooth each duration before averaging within the two families', () => {
  const [fast, other] = likelihood([
    { positive: 0, available: 0 }, { positive: 3, available: 3 },
    { positive: 0, available: 2 }, { positive: 1, available: 2 }, { positive: 0, available: 3 },
  ])
  close(fast, (.5 + .8) / 2)
  close(other, (.25 + .5 + .2) / 3)
})

test('each bit updates the odds of a tendency, and missing rounds still age the history', () => {
  assert.equal(belief([], [1, 0]), .5)
  close(belief([true], [1, 0]), .68)
  close(belief([true, false], [1, 0]), .5)
  close(belief([true, null, null, false, null], [1, 0]), .32)
  close(belief([true, null, null, null, null], [1, 0]), .5)
  // A positive bit is less likely against a fast opponent for this signal.
  close(belief([true, true], [.25, .75]), (.8 * .35**2 + .2 * .65**2) / (.35**2 + .65**2))
})

test('return the earliest maximizing slot with equal weight per family at neutral odds', () => {
  const values = flat()
  assert.equal(plan(values, .5), 0)
  values[1] = values[3] = [1, 1, 0, 0, 0]
  values[10] = [0, 0, .9, .9, .9]
  assert.equal(plan(values, .5), 1)
  assert.equal(plan(values, .2), 10)
})

test('reject malformed calibration counts, evidence, probabilities and forecast shapes', () => {
  assert.throws(() => likelihood([]))
  for (const positive of [-1, 1.5, 3]) {
    assert.throws(() => likelihood(Array(5).fill({ positive, available: 2 })))
  }
  assert.throws(() => belief([1 as unknown as boolean], [.5, .5]))
  assert.throws(() => belief([], [NaN, 1]))
  assert.throws(() => belief([false], [1, 1]))
  assert.throws(() => plan(flat(), 1.1))
  assert.throws(() => plan(flat().slice(1), .5))
  const values = flat()
  values[10].pop()
  assert.throws(() => plan(values, .5))
  values[10].push(Infinity)
  assert.throws(() => plan(values, .5))
})
