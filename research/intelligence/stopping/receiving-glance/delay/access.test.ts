import assert from 'node:assert/strict'
import test from 'node:test'
import { access, command, observations, wait } from './access.ts'

test('different intended pass targets can produce the same physical approach', () => {
  const chase = { target: { x: 3, y: 0 }, action: 'chase' as const, swing: 0,
    facing: 1, reason: 'Approach', aim: { x: 5, y: 8 } }
  assert.deepEqual(command(chase), command({ ...chase, reason: 'Turn', aim: { x: 6, y: 8 } }))
  for (const change of [{ target: { x: 2, y: 0 } }, { swing: 1 }, { facing: 0 }])
    assert.notDeepEqual(command(chase), command({ ...chase, ...change }))
})

test('withhold the five early commands without queueing an old bearing or restarting the clock', () => {
  const gate = access(30, wait)
  assert.equal(wait, 5)
  assert.equal(gate.ask(29, 1), 1)
  assert.equal(gate.ask(30, 2), undefined)
  assert.equal(gate.ask(32, undefined), undefined)
  assert.equal(gate.ask(34, 1), undefined)
  assert.equal(gate.ask(35, undefined), undefined)
  assert.equal(gate.ask(37, 0), 0)
  assert.equal(gate.ask(39, -1), -1)
  assert.deepEqual(gate.offers, [{ tick: 30, bearing: 2, allowed: false },
    { tick: 34, bearing: 1, allowed: false }, { tick: 37, bearing: 0, allowed: true },
    { tick: 39, bearing: -1, allowed: true }])
})

test('a request on the boundary cannot change a view or decision until the next tick', () => {
  const gate = access(20, wait)
  gate.ask(20, -1)
  assert.equal(gate.ask(25, .25), .25)
  gate.ask(28, -.5)
  const seen = [{ tick: 26, turned: true, rivals: false, mates: false, ball: false },
    { tick: 27, turned: true, rivals: true, mates: false, ball: false }]
  const closed = observations(20, 25, undefined, gate.offers, seen)
  assert.equal(closed.request, 5)
  assert.equal(closed.turn, null)
  assert.equal(closed.rivals, null)
  assert.equal(closed.allowed, 1)
  const first = observations(20, 27, 26, gate.offers, seen)
  assert.equal(first.turn, 6)
  assert.equal(first.rivals, 7)
  assert.equal(first.beforeChoice, true)
  assert.equal(first.rivalsByChoice, false)
  assert.equal(observations(20, 27, 27, gate.offers, seen).rivalsByChoice, true)
})

test('do not credit new looks after a stoppage, or sight from an earlier opportunity', () => {
  const gate = access(15, wait)
  gate.ask(15, 1)
  gate.ask(20, 0)
  const closed = observations(15, 19, 16, gate.offers, [])
  assert.equal(closed.request, null)
  assert.equal(closed.blocked, 1)
  assert.equal(closed.beforeChoice, false)
  assert.equal(observations(15, 23, 20, gate.offers, []).beforeChoice, false)
  assert.equal(observations(15, 23, undefined, gate.offers, []).beforeChoice, false)
  assert.equal(access(15, 0).ask(15, .25), .25)
  assert.equal(access(15, Infinity).ask(80, .25), undefined)
  assert.throws(() => observations(15, 28, 24, gate.offers,
    [{ tick: 20, turned: true, rivals: true, mates: false, ball: false }]))
})
