import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, GRAVITY, RADIUS, type Ball } from '../src/physics/types.ts'
import { bootHeight, separated, yieldToBall } from '../src/small-match/ankle.ts'
import { bootRadius, field, type Boot, type Intent, type Runner } from '../src/small-match/model.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const player: Runner = { id: 'block', team: 0, number: 6, keeper: false, x: -.4, y: 0, vx: 0, vy: 0, facing: 0 }
const hold: Intent = { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait.' }
const stationary: Boot = { x: 0, y: 0, phase: 0, swing: 0, plant: -1 }
const ball = (x: number, z: number, vx = 0, vz = 0, y = 0): Ball =>
  ({ position: v(x, y, z), velocity: v(vx, 0, vz), spin: v() })
function step(q: Ball, start = stationary, end = start, spent = new Set<number>()) {
  return stepBall(q, [player], [{ ...hold, swing: end.swing }], { start: [start], end: [end], spent }, 0)
}
function clearance(q: Ball, boot = stationary) {
  const { x, y, z } = q.position
  const radial = Math.max(0, Math.hypot(x - boot.x, y - boot.y) - bootRadius)
  return Math.hypot(radial, Math.max(0, z + RADIUS - bootHeight)) - RADIUS
}

test('a projected overlap above the side leaves the ball and ankle alone', () => {
  for (const q of [ball(.171, .11976, -.5, -.2), ball(.06, .124, -10, -1, .205)]) {
    const spent = new Set<number>(), ankles = new Map()
    const out = step(q, stationary, { ...stationary, swing: 5 }, spent)
    assert.deepEqual(out.contacts, [])
    assert.deepEqual(out.ball, stepBall(q, [], [], { start: [], end: [], spent: new Set() }, 0).ball)
    assert(clearance(out.ball) > .002)
    assert(separated(stationary, out.ball.position))
    yieldToBall(ankles, [stationary], out.ball)
    assert.equal(ankles.size, 0)
    assert.equal(spent.size, 0)
  }
})

test('a falling ball contacts the ring with both vertical and horizontal response', () => {
  for (const sign of [-1, 1]) {
    const x = sign * (bootRadius + .8 * RADIUS)
    const q = ball(x, bootHeight - .4 * RADIUS + .004, 0, -1)
    const out = step(q)
    assert.equal(out.contacts.length, 1)
    const { incident, fraction, kind } = out.contacts[0]
    assert.equal(kind, 'touch')
    assert(Math.abs(clearance(incident)) < 1e-9)
    assert(fraction > .4 && fraction < .6)
    assert(out.ball.velocity.x * sign > 0 && out.ball.velocity.z > incident.velocity.z)
    assert(clearance(out.ball) > 0)
  }
})

test('normal approach includes descent and rejects an outgoing overlap even with a swing', () => {
  const z = bootHeight - .4 * RADIUS
  const x = bootRadius + .8 * RADIUS
  const closing = step(ball(x, z, .2, -1))
  assert.equal(closing.contacts.length, 1)
  const spent = new Set<number>()
  const departing = step(ball(.198, .056, 2, -.1), stationary, { ...stationary, swing: 5 }, spent)
  assert.deepEqual(departing.contacts, [])
  assert.equal(spent.size, 0)
})

test('a fast spinning pass can graze the ring between two free endpoints', () => {
  for (const sign of [1, -1]) {
    for (const y of [.18, .19]) {
      const q = ball(sign * .14, .08, -sign * 35, 0, sign * y)
      q.spin.z = 30
      assert(clearance(q) > 0)
      const free = stepBall(q, [], [], { start: [], end: [], spent: new Set() }, 0)
      assert(clearance(free.ball) > 0)
      const out = step(q)
      assert.equal(out.contacts.length, y === .18 ? 1 : 0)
      if (out.contacts.length) assert(Math.abs(clearance(out.contacts[0].incident)) < 1e-9)
    }
  }
})

test('the top carries a settled drop until the supporting boot moves away', () => {
  for (const x of [0, -.08, .08]) {
    let q = ball(x, .124, 0, -1)
    const ankles = new Map()
    let loads = 0
    for (let k = 0; k < 24; k++) {
      const r = step(q)
      q = r.ball
      loads += r.contacts.length
      assert(q.position.z >= bootHeight - 1e-9)
      yieldToBall(ankles, [stationary], q)
    }
    assert.equal(loads, 2)
    assert.equal(ankles.size, 0)
    assert.equal(q.position.z, bootHeight)
    assert.deepEqual(q.velocity, v())
    if (x) {
      const end = { ...stationary, x: -.04 * Math.sign(x) }
      const release = step(q, stationary, end)
      assert.deepEqual(release.contacts, [])
      assert(Math.abs(release.ball.velocity.z + GRAVITY * DT / 2) < 1e-9)
    }
  }
})

test('the rim competes with the line and an actual post rebound in time order', () => {
  for (const sign of [-1, 1]) {
    const line = field.length / 2 + RADIUS
    for (const x of [.18, .19]) {
      const q = ball(sign * (line - .04), .08, sign * 10)
      const boot = { ...stationary, x: sign * (line + x) }
      const out = step(q, boot)
      if (x === .19) {
        assert.equal(out.exit?.kind, 'goal')
        assert.deepEqual(out.contacts, [])
      } else {
        assert.equal(out.contacts.length, 1)
        assert(Math.abs(clearance(out.contacts[0].incident, boot)) < 1e-9)
      }
    }
    const q = ball(sign * 15.81, .08, sign * 16, 0, 2.05)
    const boot = { ...stationary, x: sign * 15.605, y: 2.05 }
    const out = step(q, boot)
    assert.equal(out.frameHits?.[0].part, 'post')
    assert(out.contacts[0].fraction > out.frameHits![0].fraction)
    assert(Math.abs(clearance(out.contacts[0].incident, boot)) < 1e-9)
  }
})

test('a separating overlap can load again only after a real opening and return', () => {
  for (const sign of [-1, 1]) {
    const spent = new Set<number>()
    const departure = ball(sign * (bootRadius + RADIUS - .0005), 0, sign)
    const facing = sign > 0 ? 0 : Math.PI
    const out = stepBall(departure, [{ ...player, facing }], [{ ...hold, facing, swing: 5 }],
      { start: [stationary], end: [{ ...stationary, swing: 5 }], spent }, 0)
    assert.deepEqual(out.contacts, [])
    assert.equal(spent.size, 0)
    for (const radial of [0, .6]) {
      const up = Math.sqrt(1 - radial ** 2)
      const x = radial ? bootRadius + radial * (RADIUS - 1e-6) : .05
      const z = bootHeight - RADIUS + up * (RADIUS - 1e-6)
      const returning = ball(sign * x, z, 0, .02)
      const hit = step(returning)
      assert.equal(hit.contacts.length, 1)
      const c = hit.contacts[0]
      assert(c.fraction > .4 && c.fraction < .6 && c.incident.velocity.z < 0)
      assert(Math.abs(clearance(c.incident)) < 1e-9)
      assert.deepEqual(step(ball(sign * x, z, 0, .2)).contacts, [])
    }
  }
})

test('a ground sweep already inside the search margin still waits for actual contact', () => {
  const q = ball(bootRadius + RADIUS + 1e-6, 0, -.4)
  const out = step(q)
  assert.equal(out.contacts.length, 1)
  assert(out.contacts[0].fraction > 0)
  assert(Math.abs(clearance(out.contacts[0].incident)) < 1e-9)
})

test('a resting ball crosses tangent tops without a kick and falls through a real gap', () => {
  for (const sign of [-1, 1]) {
    for (const space of [0, .001, .12]) {
      const first = { ...stationary, x: -sign * (bootRadius - .01) }
      const second = { ...stationary, x: sign * (bootRadius + .01 + space) }
      for (const start of [[first, second], [second, first]]) {
        const end = start.map(f => ({ ...f, x: f.x - sign * .04 }))
        const players = start.map(f => ({ ...player, id: f === first ? 'first' : 'second' }))
        const q = ball(0, bootHeight)
        const out = stepBall(q, players, [hold, hold], { start, end, spent: new Set() }, 0)
        if (!space) {
          assert.deepEqual(out.contacts, [])
          assert.deepEqual(out.ball, q)
        } else if (space < .01) {
          assert.deepEqual(out.contacts.map(c => players[c.index].id), ['second'])
          const c = out.contacts[0]
          assert(c.fraction > .25 && c.fraction < .275)
          assert(c.incident.velocity.z < 0)
          assert(Math.abs(clearance(c.incident, { ...second, x: second.x - sign * .04 * c.fraction })) < 1e-9)
        } else {
          assert.deepEqual(out.contacts, [])
          assert(Math.abs(out.ball.velocity.z + GRAVITY * DT * .75) < 1e-9)
        }
      }
    }
  }
})
