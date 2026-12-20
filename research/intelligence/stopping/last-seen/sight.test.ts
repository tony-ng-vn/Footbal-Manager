import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent, Runner } from '../../../../src/small-match/model.ts'
import { features } from '../../../small-match/release/policy.ts'
import { atRelease, start } from './sight.ts'

const self: Runner = { id: 'p', number: 3, team: 0, keeper: false, facing: 0, x: -1, y: 0, vx: 3, vy: 0 }
const mate = { ...self, id: 'm', number: 2, x: 8, age: .4 }
const fresh = { ...self, id: 'q', team: 1 as const, x: 6, y: 2, vx: -3, vy: -1, age: 0 }
const hidden = { ...fresh, id: 'r', number: 1, x: .75, y: 0, age: .1 }
const view: Belief = { tick: 57, self, ball: { x: 0, y: 0, vx: 0, vy: 0, age: 0 },
  others: [mate, fresh, hidden], justTouched: false }
const plan: Intent = { action: 'pass', swing: 10, target: { x: -.5, y: 0 },
  aim: { x: 8, y: 0 }, facing: 0, reason: 'Pass into space.' }

test('the release comparison excludes only old rival geometry and preserves the track count', () => {
  const saved = structuredClone({ view, plan })
  const { remember, current } = atRelease(view, plan)
  const expected = features({ ...view, others: [mate, fresh] }, plan)
  assert.deepEqual(remember, features(view, plan))
  assert.equal(remember.context[0], .65)
  assert.equal(current.context[0], 0)
  assert.equal(current.context[1], 2 / 3)
  expected.context[1] = 2 / 3
  assert.deepEqual(current, expected)
  assert.deepEqual({ view, plan }, saved)
})

test('fresh rivals and old teammates contribute equally to both choices', () => {
  const observed = { ...view, others: [mate, fresh] }
  const { remember, current } = atRelease(observed, plan)
  assert.deepEqual(remember, current)
  assert.deepEqual(remember, features(observed, plan))
  assert.equal(start(remember), start(current))
})
