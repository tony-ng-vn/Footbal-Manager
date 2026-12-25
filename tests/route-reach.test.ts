import { stopsShort } from '../src/small-match/rules/contact.ts'
import { RADIUS } from '../src/physics/types.ts'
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

test('the same rolling shot can reach a nearby goal but stop short from distance', () => {
  for (const sign of [-1, 1]) {
    const ball = { position: { x: sign * 37, y: 1, z: 0 }, velocity: { x: sign * 2, y: 0, z: 0 },
      spin: { x: 0, y: sign * 2 / RADIUS, z: 0 } }
    const saved = structuredClone(ball)
    assert.equal(stopsShort(ball, sign * 52.5), true)
    assert.deepEqual(ball, saved)
    ball.position.x = sign * 52
    assert.equal(stopsShort(ball, sign * 52.5), false)
  }
})
