import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, GRAVITY, type Ball } from '../src/physics/types.ts'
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

test('the top reacts vertically to a descending ball and supports it until release', () => {
  for (const x of [0, -.08, .08]) {
    let ball: Ball = { position: v(x, 0, .124), velocity: v(0, 0, -1), spin: v() }
    const spent = new Set<number>(), ankles = new Map()
    let impacts = 0
    for (let i = 0; i < 24; i++) {
      const end = [boot]
      const result = stepBall(ball, [player], [hold], { start: [boot], end, spent, ankles }, 0)
      ball = result.ball
      if (i === 0) {
        assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
        assert(ball.velocity.z > 0)
      }
      assert.equal(ball.velocity.x, 0)
      assert(ball.position.z >= bootHeight - 1e-9)
      yieldToBall(ankles, end, ball)
      assert.equal(ankles.size, 0)
      impacts += result.contacts.length
    }
    assert.equal(impacts, 2)
    assert.equal(ball.position.z, bootHeight)
    assert.equal(ball.velocity.z, 0)
    const end = [{ ...boot, x: x > 0 ? -.12 : .12 }]
    const release = stepBall(ball, [player], [hold], { start: [boot], end, spent }, 0)
    assert.deepEqual(release.contacts, [])
    assert(release.ball.position.z < bootHeight && release.ball.velocity.z < 0)
  }
})

test('a diagonal drop onto the top cannot become a lateral strike', () => {
  const ball = { position: v(.08, 0, .124), velocity: v(-1, 0, -1), spin: v() }
  const spent = new Set<number>()
  const result = stepBall(ball, [player], [{ ...hold, swing: 5 }],
    { start: [boot], end: [{ ...boot, swing: 5 }], spent }, 0)
  assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
  assert(result.ball.velocity.z > 0 && result.ball.velocity.x < 0)
  assert.equal(spent.size, 0)
})

test('gravity takes over at the instant the supporting foot leaves', () => {
  for (const side of [-1, 1]) {
    const ball = { position: v(.08 * side, 0, bootHeight), velocity: v(), spin: v() }
    const end = [{ ...boot, x: -.04 * side }]
    const result = stepBall(ball, [player], [hold], { start: [boot], end, spent: new Set() }, 0)
    assert.deepEqual(result.contacts, [])
    const falling = DT / 2
    assert(Math.abs(result.ball.velocity.z + GRAVITY * falling) < 1e-9)
    assert(Math.abs(result.ball.position.z - (bootHeight - GRAVITY * falling ** 2 / 2)) < 1e-10)
  }
})

test('a second foot meeting a supported ball cannot turn the top into a lateral wall', () => {
  for (const order of [[0, 1], [1, 0]]) {
    const ball = { position: v(0, 0, bootHeight), velocity: v(), spin: v() }
    const start = order.map(i => ({ ...boot, x: i ? .22 : -.08 }))
    const end = order.map(i => ({ ...boot, x: i ? .22 - 3 * DT : -.08 }))
    const players = order.map(i => ({ ...player, id: String(i) }))
    const result = stepBall(ball, players, [hold, hold], { start, end, spent: new Set() }, 0)
    assert.deepEqual(result.contacts.map(c => players[c.index].id), ['1'])
    assert.equal(result.contacts[0].incident.position.z, bootHeight)
    assert.equal(result.contacts[0].incident.velocity.z, 0)
    assert(result.ball.velocity.x < -3)
    assert.equal(result.ball.position.z, bootHeight)
  }
})

test('a spinning flight must actually graze the boot between clear endpoints', () => {
  function graze(y: number, spin: number, delay = 0) {
    const ball: Ball = { position: v(.06, y, .118), velocity: v(-10, 0, -1), spin: v(0, 0, spin) }
    advance(ball, { surface: 'dry', wind: v() }, delay)
    const { contacts } = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    return contacts.map(c => {
      assert(Math.hypot(c.position.x, c.position.y) <= contactDistance + 1e-10)
      return delay + c.fraction * DT
    })
  }
  assert.deepEqual(graze(.210033, 35), [])
  const [hit] = graze(.20997, -35)
  assert(hit > .0058 && hit < .006)
  assert(Math.abs(graze(.20997, -35, .002)[0] - hit) < 1e-6)
  assert.deepEqual(graze(.20998, -35), [])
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

test('after an overhead miss only a new approach can close the gap', () => {
  for (const side of [1, -1]) {
    const facing = side < 0 ? Math.PI : 0
    const p = { ...player, facing }
    const intent = { ...hold, facing, swing: 5 }
    let ball = { position: v(.14 * side, 0, .121), velocity: v(.42 * side, 0, -.7), spin: v() }
    let start = [boot]
    const spent = new Set<number>(), ankles = new Map()
    for (let i = 0; i < 6; i++) {
      const end = [{ ...boot, swing: 5 }]
      recover(ankles, end, ball, start)
      const result = stepBall(ball, [p], [intent], { start, end, spent, ankles }, 0)
      assert.deepEqual(result.contacts, [])
      assert.equal(spent.size, 0)
      ball = result.ball
      yieldToBall(ankles, end, ball)
      start = end
    }
    assert(ankles.has(0))
    const end = [{ ...boot, x: .04 * side, swing: 5 }]
    recover(ankles, end, ball, start)
    const next = stepBall(ball, [p], [intent], { start, end, spent, ankles }, 0)
    assert.deepEqual(next.contacts.map(c => c.kind), ['strike'])
    assert(next.contacts[0].fraction > 0)
    assert(spent.has(0))
  }
})
