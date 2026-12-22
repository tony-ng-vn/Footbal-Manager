import assert from 'node:assert/strict'
import test from 'node:test'
import { DT } from '../src/physics/types.ts'
import { contactDistance, type Runner, type Boot, type Intent } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'

function catchBall(side: number, speed: number, swing: number, vx: number, distance: number) {
  const facing = side < 0 ? Math.PI : 0
  const p: Runner = { id: 'run', team: 0, number: 8, keeper: false, facing,
    x: -.4 * side, y: 0, vx: side * speed, vy: 0 }
  const request: Intent = { target: p, facing, swing, action: 'pass', reason: 'Pass.' }
  const a: Boot = { x: 0, y: 0, swing: 0, plant: 1, phase: 0 }
  const end = { ...a, x: side * speed * DT, swing }
  const ball = { position: { x: side * distance, y: 0, z: 0 },
    velocity: { x: side * vx, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 } }
  const spent = new Set<number>()
  const r = stepBall(ball, [p], [request], { start: [a], end: [end], spent }, 0)
  return { ...r, spent, end }
}

test('a weak wind-up cannot erase a real catch or spend the pending swing', () => {
  for (const side of [-1, 1]) {
    const out = catchBall(side, 4, .3, 1, contactDistance + .01)
    assert.deepEqual(out.contacts.map(c => c.kind), ['touch'])
    const hit = out.contacts[0]
    assert(Math.abs(Math.abs(hit.position.x - out.end.x * hit.fraction) - contactDistance) < 1e-9)
    assert.equal(out.spent.size, 0)
    assert(out.ball.velocity.x * side > 1)
    assert.deepEqual(catchBall(side, 4, .3, 1, contactDistance + .03).contacts, [])
    assert.deepEqual(catchBall(side, 4, .3, 5, contactDistance).contacts, [])
  }
})

test('standing and incoming powered contacts keep their original strike classification', () => {
  for (const side of [-1, 1]) {
    for (const r of [catchBall(side, 0, 5, 0, contactDistance), catchBall(side, 4, .3, -4, contactDistance + .01)]) {
      assert.deepEqual(r.contacts.map(c => c.kind), ['strike'])
      assert(r.spent.has(0))
    }
  }
})
