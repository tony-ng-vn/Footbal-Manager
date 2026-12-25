import test from 'node:test'
import assert from 'node:assert/strict'
import { danger, passDanger } from '../src/small-match/perception/reach.ts'

test('a defender late at the nearest crossing can still beat the receiver', () => {
  const from = { x: 0, y: 0 }, to = { x: 18, y: 0 }
  const defender = { id: 'b', number: 4, team: 1 as const, keeper: false, facing: 0,
    x: 5, y: 3, vx: 5, vy: 0, age: 0 }
  const risk = passDanger([defender], from, to, 10)
  assert.ok(danger([defender], from, to, 7, 10) < .5)
  assert.ok(risk > passDanger([{ ...defender, vx: -5 }], from, to, 10))
  assert.ok(risk > passDanger([{ ...defender, age: 1 }], from, to, 10))
  assert.equal(passDanger([defender, defender], from, to, 10), risk)
  assert.equal(passDanger([], from, to, 10), 0)
  assert.equal(passDanger([{ ...defender, y: 0 }], from, to, 10), 1)
})
