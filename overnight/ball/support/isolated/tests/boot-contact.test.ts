import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, type Ball } from '../src/physics/types.ts'
import { bootHeight, recover, yieldToBall } from '../src/small-match/ankle.ts'
import { contactDistance, type Boot, type Intent, type Runner } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { advance } from '../src/small-match/turf.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const player: Runner = { id: 'block', team: 0, number: 6, keeper: false, x: -.4, y: 0, vx: 0, vy: 0, facing: 0 }
const hold: Intent = { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait.' }
const boot: Boot = { x: 0, y: 0, phase: 0, swing: 0, plant: -1 }

test('a pass can descend into reach after it has crossed the side of the boot', () => {
  for (const side of [-1, 1]) {
    const pass = (z: number, y = .205, delay = 0, vz = -1) => {
      const ball: Ball = { position: v(.06, side * y, z), velocity: v(-10, 0, vz), spin: v() }
      advance(ball, { surface: 'dry', wind: v() }, delay)
      return stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    }
    const result = pass(.124)
    assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
    const { fraction, incident } = result.contacts[0]
    assert(fraction * DT > .0039 && fraction * DT < .004)
    assert(incident.position.z <= bootHeight && incident.position.z > bootHeight - 1e-8)
    assert(Math.hypot(incident.position.x, incident.position.y) <= contactDistance)
    assert(side * result.ball.velocity.y > 0)
    assert.equal(pass(.124, .205, .004).contacts[0].fraction, 0)
    assert.equal(pass(.119).contacts.length, 1)
    assert.equal(pass(.127).contacts.length, 0) // Already separating when low.
    assert.equal(pass(.124, contactDistance + .001).contacts.length, 0)
    assert.equal(pass(.124, .205, 0, 1).contacts.length, 0)
  }
})

test('a late descent cannot spend a swing on a separating ball or extend the top', () => {
  for (const sign of [-1, 1]) {
    const facing = sign < 0 ? Math.PI : 0
    const end = { ...boot, swing: 5 }
    for (const [offset, vx, vy] of [[.18, 1, 0], [.18, 0, 1], [.101, 0, 0], [.211, 0, 0]]) {
      const ball = { position: v(sign * offset, 0, .124), velocity: v(sign * vx, vy, -1), spin: v() }
      const spent = new Set<number>()
      const result = stepBall(ball, [{ ...player, facing }], [{ ...hold, facing, swing: 5 }],
        { start: [boot], end: [end], spent }, 0)
      const free = stepBall(ball, [], [], { start: [], end: [], spent: new Set() }, 0)
      assert.deepEqual(result.contacts, [])
      assert.deepEqual(result.ball, free.ball)
      assert.equal(spent.size, 0)
    }
  }
})

test('an elevated ball leaving the foot cannot receive a late kick on the next sweep', () => {
  for (const height of [.124, bootHeight, .119]) {
    for (const side of [-1, 1]) {
      const facing = side < 0 ? Math.PI : 0
      const p = { ...player, facing }
      const intent = { ...hold, facing, swing: 5 }
      const spent = new Set<number>(), ankles = new Map()
      let start = [boot]
      let ball = { position: v(.18 * side, 0, height), velocity: v(side, 0, -1), spin: v() }
      for (let step = 0; step < 6; step++) {
        const end = [{ ...boot, swing: 5 }]
        recover(ankles, end, ball, start)
        const result = stepBall(ball, [p], [intent], { start, end, spent, ankles }, 0)
        assert.deepEqual(result.contacts, [])
        assert.equal(spent.size, 0)
        ball = result.ball
        yieldToBall(ankles, end, ball)
        start = end
      }
    }
  }
  // A planted strike on a stationary ground ball is still eligible.
  const spent = new Set<number>()
  const strike = stepBall({ position: v(contactDistance), velocity: v(), spin: v() },
    [player], [{ ...hold, swing: 5 }], { start: [boot], end: [{ ...boot, swing: 5 }], spent }, 0)
  assert.deepEqual(strike.contacts.map(c => c.kind), ['strike'])
  assert(spent.has(0))
})

test('an airborne pass can dip into reach and rise again in one step', () => {
  for (const z of [.120055, .12009]) {
    const ball = { position: v(.14, .19, z), velocity: v(-35, 0, -.035), spin: v(0, 120) }
    const dry = { surface: 'dry' as const, wind: v() }
    const middle = structuredClone(ball), end = structuredClone(ball)
    advance(middle, dry, DT / 2)
    advance(end, dry, DT)
    assert(end.position.z > bootHeight)
    assert(Math.hypot(middle.position.x, middle.position.y) < contactDistance)
    const dips = middle.position.z < bootHeight
    assert.equal(dips, z === .120055)
    const out = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    assert.equal(out.contacts.length, dips ? 1 : 0)
    if (dips) {
      const c = out.contacts[0]
      assert(c.fraction < .5 && c.incident.velocity.z < 0)
      assert(c.incident.position.z <= bootHeight)
    }
  }
})
