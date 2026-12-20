import assert from 'node:assert/strict'
import test from 'node:test'
import { clearance, forecast, score } from './forecast.ts'

const from = { x: 1, y: 1 }, to = { x: 4, y: 5 }
const near = { id: 'n', x: 1, y: 4, vx: 8, vy: -4 }
const far = { id: 'f', x: 40, y: 1, vx: 0, vy: 0 }

test('the lane includes both endpoints and a stationary target', () => {
  assert.equal(clearance(from, to, [{ x: -2, y: -3 }, { x: 10, y: 13 }]), 5)
  assert.equal(clearance(from, to, [{ x: 7, y: 9 }]), 5)
  assert.equal(clearance(from, to, [{ x: 2.5, y: 3 }]), 0)
  assert.equal(clearance(from, from, [to]), 5)
})

test('score the same rival set in the future, ignoring unpaired players and overruns', () => {
  const estimate = forecast(from, to, [near, far], [{ ...near, vx: 0, vy: 0 }, far])
  const copy = structuredClone(estimate)
  const actual = [{ id: 'other', x: 1, y: 1 }, far, { id: 'n', x: 7, y: 9 }]
  const result = score(estimate, actual)
  assert.equal(result.actual, 5)
  assert.equal(result.early, result.still)
  assert.ok(Math.abs(result.still - 1.8) < 1e-9)
  assert.ok(Math.abs(result.late - .4) < 1e-9)
  assert.deepEqual(estimate, copy)
  assert.throws(() => score(estimate, [far]), /Missing/)
  assert.throws(() => forecast(from, to, [near], [far]))
})
