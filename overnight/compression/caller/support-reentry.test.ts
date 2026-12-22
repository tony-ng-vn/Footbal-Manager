import assert from 'node:assert/strict'
import test from 'node:test'
import { DT } from '../src/physics/types.ts'
import { contactDistance, type Boot, type Runner } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'

// A slow planted boot starts a 3 m/s swing. The other boot is 1 mm clear.
// Shift the launch within the step without changing the two impact speeds.
function rebound(remaining: number, sign: number, reverse: boolean) {
  const order = reverse ? [-1, 1] : [1, -1]
  const feet = (t: number) => order.map((side): Boot => ({
    x: sign * (side === 1 ? -contactDistance + .1 * (t - DT + remaining) : contactDistance + .001),
    y: 0, swing: side === 1 ? 3 : 0, plant: 1, phase: 0,
  }))
  const players = order.map((side, i): Runner => ({
    id: side === 1 ? 'kicker' : 'blocker', team: side === 1 ? 0 : 1, number: 8, keeper: false,
    x: feet(0)[i].x, y: 0, vx: 0, vy: 0, facing: sign * side > 0 ? 0 : Math.PI,
  }))
  const intents = players.map((p, i) => ({ action: 'pass' as const, target: p, facing: p.facing,
    swing: feet(0)[i].swing, reason: 'Play through the gap.' }))
  const zero = { x: 0, y: 0, z: 0 }
  const result = stepBall({ position: zero, velocity: zero, spin: zero }, players, intents,
    { start: feet(0), end: feet(DT), spent: new Set() }, 0)
  return result.contacts.map(c => ({ id: players[c.index].id, kind: c.kind, t: c.fraction * DT }))
}

test('a previous contact cannot pull across a gap before the step ends', () => {
  for (const sign of [1, -1]) for (const reverse of [false, true]) {
    const hits = rebound(.0009, sign, reverse)
    assert.deepEqual(hits.map(h => h.id), ['kicker', 'blocker'])
    assert.ok(hits[1].t > hits[0].t)
  }
})

test('with enough time, the returning ball meets the first boot later in the same step', () => {
  for (const sign of [1, -1]) for (const reverse of [false, true]) {
    const hits = rebound(.006, sign, reverse)
    assert.deepEqual(hits.map(h => [h.id, h.kind]),
      [['kicker', 'strike'], ['blocker', 'touch'], ['kicker', 'touch']])
    // About 1 mm to close at less than 1 m/s after the block.
    assert.ok(hits[2].t - hits[1].t > .001)
    assert.ok(hits[2].t < DT)
  }
})
