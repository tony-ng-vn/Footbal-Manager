import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Team } from '../../../../src/small-match/model.ts'
import { changes, optionsFor, type Chooser } from './visibility.ts'

const self = { id: 'p', team: 0 as const, number: 8, keeper: false, x: 1, y: 0, vx: 0, vy: 0, facing: 0 }
const runner = (id: string, team: Team, age = 0) => ({ ...self, id, team, age })
const view: Belief = { self, others: [runner('a', 0), runner('b', 0, .1), runner('x', 1), runner('y', 1, .2)],
  ball: { x: 3, y: 0, vx: -6, vy: 0, age: 0 }, gaze: -1, tick: 20, justTouched: false }

test('gaining a sighting, refreshing memory and adding a passing option are different events', () => {
  const next: Belief = { ...view, ball: { ...view.ball!, age: .05 }, gaze: -.7,
    others: [runner('a', 0, .05), runner('b', 0), runner('y', 1), runner('z', 1)] }
  const delta = changes(view, next, b => b === view ? ['a', 'b'] : ['b'])
  assert.deepEqual(delta.mates, { gained: ['b'], lost: ['a'], refreshed: ['b'], remembered: ['a'] })
  assert.deepEqual(delta.rivals, { gained: ['y', 'z'], lost: ['x'], refreshed: ['y'], remembered: [] })
  assert.deepEqual(delta.options, { gained: [], lost: ['a'] })
  assert.equal(delta.ball, -1)
  const reverse = changes(next, view, () => [])
  assert.equal(reverse.ball, 1)
  assert.deepEqual(reverse.rivals.gained, delta.rivals.lost)
})

test('a private diagnostic keeps eligible remembered receivers and skips an unknown ball', () => {
  let calls = 0
  const choose: Chooser = (belief, ball, { value, offside }) => {
    calls++
    assert(offside)
    assert.equal(belief.ball, ball)
    assert.equal(value(belief, {}, { base: 4 }), 4)
    assert.equal(value(belief, {}, { base: 2, receiver: belief.others[1] }), 2)
  }
  const options = optionsFor(choose, { pitch: {}, homeDirection: 1, offside: true })
  assert.deepEqual(options(view), ['b'])
  assert.deepEqual(options({ ...view, ball: undefined }), [])
  assert.equal(calls, 1)
})

test('visibility comparisons require the same observer at the same time in the same physical state', () => {
  const options = () => []
  assert.throws(() => changes(view, { ...view, tick: 21 }, options))
  assert.throws(() => changes(view, { ...view, self: { ...self, id: 'other' } }, options))
  assert.throws(() => changes(view, { ...view, self: { ...self, x: 7 } }, options))
})
