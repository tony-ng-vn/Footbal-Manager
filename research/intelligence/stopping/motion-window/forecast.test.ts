import assert from 'node:assert/strict'
import test from 'node:test'
import { clearance, combined, forecast, score } from './forecast.ts'

const from = { x: 1, y: 1 }, to = { x: 4, y: 5 }
const near = { id: 'n', x: 1, y: 4, vx: 8, vy: -4 }
const far = { id: 'f', x: 40, y: 1, vx: 0, vy: 0 }

test('two past intervals predict the next mean velocity under a constant acceleration', () => {
  // At t = 0, v = (2, 1) m/s and a = (4, -2) m/s squared.
  const result = combined({ vx: 1.9, vy: 1.05 }, { vx: 1.6, vy: 1.2 })
  assert.ok(Math.abs(result.vx - 2.5) < 1e-12)
  assert.ok(Math.abs(result.vy - .75) < 1e-12)
})

test('limit both vectors without changing direction or clipping an observed excess speed', () => {
  const zero = { vx: 0, vy: 0 }
  const turn = combined(zero, { vx: -3, vy: -4 })
  assert.ok(Math.abs(turn.vx - .81) < 1e-12)
  assert.ok(Math.abs(turn.vy - 1.08) < 1e-12)
  const run = combined({ vx: 3, vy: 4 }, zero)
  assert.ok(Math.abs(run.vx - 3.6) < 1e-12)
  assert.ok(Math.abs(run.vy - 4.8) < 1e-12)
  const bumped = { vx: -6, vy: 1 }
  assert.deepEqual(combined(bumped, zero), bumped)
  assert.deepEqual(combined(zero, zero), zero)
})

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

test('a longer forecast changes the mean velocity under constant acceleration', () => {
  const a = { x: 0, y: 0 }, b = { x: 8, y: 0 }
  const rival = { id: 'c', x: 4, y: 1, vx: 0, vy: 2 }
  const older = { ...rival, vy: 1.7 }
  assert.deepEqual(combined(rival, older), combined(rival, older, .25))
  assert(Math.abs(combined(rival, older, .45).vy - 3) < 1e-12)
  const lane = forecast(a, b, [rival], [older], .45)
  assert(Math.abs(lane.combined - 2.35) < 1e-12)
  assert.equal(lane.late, 1.9)
  assert.deepEqual(forecast(a, b, [rival], [older]), forecast(a, b, [rival], [older], .25))
  assert.throws(() => forecast(a, b, [rival], [older], -1))
})
