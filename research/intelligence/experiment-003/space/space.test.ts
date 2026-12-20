import assert from 'node:assert/strict'
import test from 'node:test'
import { race } from './space.ts'
import { play, outcome, restart } from './trials.ts'

test('a crossing and a retreat differ even at the same distance from the lane', () => {
  const ball = { position: { x: 0, y: 0 }, velocity: { x: 12, y: 0 } }
  const near = { x: 3, y: 1, vx: 0, vy: -4, facing: Math.PI }
  const far = { x: 12, y: 0, vx: 0, vy: 0, facing: Math.PI }
  const crossing = race({ ...ball, others: [far, near] })
  const retreat = race({ ...ball, others: [{ ...near, vy: 4 }, far] })
  assert.ok(crossing.coast.gap < 0)
  assert.ok(retreat.reach.gap > 0)
  assert.ok(crossing.reach.first <= crossing.coast.first)
  assert.ok(crossing.coast.first < crossing.coast.closest)
  assert.equal(crossing.still.winner, 'far')
  assert.equal(crossing.coast.winner, 'near')
  assert.equal(retreat.coast.winner, 'far')
})

test('the sighting is independent of the hidden continuation and the assigned team', () => {
  const a = play(3300030, 12), b = play(3300030, 16)
  assert.deepEqual(a.seen, b.seen)
  assert.deepEqual(race(a.seen), race(b.seen))
  assert.deepEqual(restart(a, false).query, restart(a, true).query)
  assert.notEqual(outcome(a).y[0], outcome(b).y[0])
  assert.notEqual(outcome(a).y[2], outcome(b).y[2])
})

test('an intervening touch and a recovered reception have different labels', () => {
  const opening = play(3300009, 4)
  assert.equal(opening.end.touches[1].player, 'away-3')
  assert.equal(opening.end.control, 'home-7')
  assert.deepEqual(outcome(opening).y, [1, 0, 0, 1])
})
