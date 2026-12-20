import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent } from '../../../../src/small-match/model.ts'
import { detect, verify, stamp } from './pair.ts'

const self = { id: 'p', team: 0 as const, number: 8, keeper: false, x: 1, y: 0, vx: 0, vy: 0, facing: 0 }
const view: Belief = { self, others: [], ball: { x: 3, y: 0, vx: -6, vy: 0, age: 0 }, tick: 9, justTouched: false }
const plan: Intent = { action: 'receive', target: { x: 1, y: 0 }, facing: 0, swing: 0, reason: 'Face the ball.' }
const entry = { view, plan }

test('the same receiver cannot resample an opportunity after the first qualifying decision', () => {
  const find = detect(() => 0)
  const chase = { view, plan: { ...plan, action: 'chase' as const } }
  assert.equal(find(chase, chase), false)
  assert.equal(find(entry, entry), true)
  assert.equal(find(entry, { ...entry, view: { ...view, gaze: 1 } }), false)
  const second = { view: { ...view, self: { ...self, id: 'q' } }, plan }
  assert.equal(find(second, second), true)
  const late = { view: { ...view, tick: 54 * 20 + 1 }, plan }
  assert.equal(detect(() => 1)(late, late), false)
})

test('a disagreement before or at the trigger rejects the pair', () => {
  const find = detect(() => 1)
  assert.throws(() => find(entry, { view: { ...view, gaze: .1 }, plan }))
  assert.throws(() => find(entry, { view, plan: { ...plan, swing: 1 } }))
  assert.equal(find(entry, entry), true)
})

test('only the next decision may differ, and its inputs must still match', () => {
  const sample = { frame: { tick: 9, ball: { x: 0 }, intents: [plan], boots: [{ swing: 0 }] }, events: [] }
  const a = stamp(sample, [view], [entry])
  const b = stamp({ ...sample, frame: { ...sample.frame, intents: [{ ...plan, facing: 1 }] } }, [view], [entry])
  verify(a, a, false)
  assert.throws(() => verify(a, b, false))
  verify(a, b, true)
  const drift = stamp({ ...sample, frame: { ...sample.frame, boots: [{ swing: 1 }] } }, [view], [entry])
  assert.throws(() => verify(a, drift, true))
  const axis = stamp({ ...sample, frame: { ...sample.frame, ball: { x: -0 } } }, [view], [entry])
  assert.throws(() => verify(a, axis, true))
  assert.throws(() => verify(a, stamp(sample, [], [entry]), true))
  assert.throws(() => verify(a, stamp(sample, [view], []), false))
})
