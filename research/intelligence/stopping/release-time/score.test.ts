import assert from 'node:assert/strict'
import test from 'node:test'
import { errors, subsets, durations } from './score.ts'

test('an estimate longer than the actual elapsed time gives a positive error', () => {
  const cases = [{ actual: .1, predicted: .14 }, { actual: .4, predicted: .38 }]
  const result = errors(cases)
  assert(result)
  assert(Math.abs(result.signed - 10) < 1e-9)
  assert(Math.abs(result.absolute - 30) < 1e-9)
  assert(Math.abs(result.fixed - 150) < 1e-9)
  assert.equal(result.earlier, 1)
  assert.equal(result.later, 1)
  assert.equal(errors([]), null)
  assert.throws(() => errors([{ actual: -.01, predicted: .1 }]))
})

test('use the 13 metre outlet boundary and group by pressure at the reading', () => {
  const edge = { metres: 13, pressure: 0 }
  assert(subsets.short(edge))
  assert(!subsets.pressured(edge))
  assert(subsets.shortPressured({ ...edge, pressure: .1 }))
  assert(!subsets.longPressured({ ...edge, pressure: .1 }))
  assert(subsets.longPressured({ metres: 13.01, pressure: .1 }))
})

test('an absent strike or plant must not become a zero duration', () => {
  const base = { choice: 8, tick: 10, estimated: .33, revised: .2, plant: null, contact: null }
  const none = durations([base])
  assert.equal(none.plantMs, null)
  assert.equal(none.strikeMs, null)
  const two = durations([base, { ...base, plant: .55, contact: { time: .675 } }])
  assert.equal(two.cases, 2)
  assert.equal(two.planted, 1)
  assert.equal(two.struck, 1)
  assert.equal(two.approachMs, 100)
  assert(Math.abs(two.plantMs! - 50) < 1e-9)
  assert(Math.abs(two.strikeMs! - 175) < 1e-9)
  assert(Math.abs(two.afterPlantMs! - 125) < 1e-9)
  assert.equal(durations([]).estimatedMs, null)
})
