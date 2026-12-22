import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, type Ball } from '../src/physics/types.ts'
import { bootHeight, yieldToBall } from '../src/small-match/ankle.ts'
import { contactDistance, type Boot, type Intent, type Runner } from '../src/small-match/model.ts'
import { motor } from '../src/small-match/movement.ts'
import { stepBall } from '../src/small-match/rules/contact.ts'
import { advance } from '../src/small-match/turf.ts'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const player: Runner = { id: 'p', number: 8, team: 0, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
const hold: Intent = { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait.' }
const boot: Boot = { x: 0, y: 0, swing: 0, phase: 0, plant: -1 }

test('a weak swing cannot cancel or slow a moving boot on a live ball', () => {
  for (const sign of [-1, 1]) {
    const facing = sign > 0 ? 0 : Math.PI
    const run = (speed: number, swing: number) => {
      const p = { ...player, facing, vx: 4 * sign }
      const intent: Intent = { ...hold, action: 'pass', facing, target: v(8 * sign), swing }
      const start = [{ ...boot, x: .4 * sign }]
      const move = motor(new Map([[p.id, { ...boot, preparationSteps: 6 }]]))
      const end = move([p], [intent])
      assert.equal(end[0].swing, swing ? .5 : 0)
      const ball = { position: v(.62 * sign), velocity: v(speed * sign), spin: v() }
      const spent = new Set<number>()
      const result = stepBall(ball, [p], [intent], { start, end, spent }, 0)
      assert.deepEqual(result.contacts.map(c => c.kind), ['touch'])
      const { fraction, position } = result.contacts[0]
      const foot = start[0].x + fraction * (end[0].x - start[0].x)
      assert(Math.abs(position.x - foot) <= contactDistance + 1e-10)
      assert.equal(spent.size, 0)
      assert(sign * (result.ball.position.x - end[0].x) >= contactDistance)
      return result.ball
    }
    for (const speed of [1, 0, -1]) assert.deepEqual(run(speed, 11), run(speed, 0))
  }
})

test('a whistle stops a close race at the first contact and preserves a genuine tie', () => {
  for (const gap of [0, .00002]) {
    function press(order: number[]) {
      const ball = { position: v(), velocity: v(), spin: v() }
      const players = order.map(sign => ({ ...player, id: String(sign), facing: sign < 0 ? 0 : Math.PI }))
      const intents = players.map(p => ({ ...hold, facing: p.facing, swing: 8 }))
      const start = order.map(sign => ({ ...boot, x: sign * (.22 + (sign > 0 ? gap : 0)) }))
      const end = start.map((b, i) => ({ ...b, x: b.x - order[i] * 3 * DT, swing: order[i] > 0 ? 8 : .5 }))
      const spent = new Set<number>()
      const result = stepBall(ball, players, intents, { start, end, spent }, 0, undefined, undefined, 1, () => true)
      assert.equal(result.stoppedAt, result.contacts[0].fraction)
      assert.equal(result.contacts.length, gap ? 1 : 2)
      assert.equal(spent.size, gap ? 0 : 1)
      return { velocity: result.ball.velocity, time: result.stoppedAt,
        events: result.contacts.map(c => [players[c.index].id, c.kind]) }
    }
    assert.deepEqual(press([1, -1]), press([-1, 1]))
  }
})

test('a prepared foot can strike once from rest, only within the same disc', () => {
  for (const extra of [0, .00001]) {
    const ball = { position: v(contactDistance + extra), velocity: v(), spin: v() }
    const end = [{ ...boot, swing: .5 }]
    const spent = new Set<number>()
    const play = () => stepBall(ball, [player], [{ ...hold, swing: 12 }],
      { start: [boot], end, spent }, 0)
    const first = play()
    assert.deepEqual(first.contacts.map(c => c.kind), extra ? [] : ['strike'])
    assert.equal(spent.size, extra ? 0 : 1)
    if (!extra) assert(first.ball.velocity.x > 0)
    assert.deepEqual(play().contacts, [])
  }
})

test('a glancing pass must enter boot height while still closing inside the disc', () => {
  for (const side of [-1, 1]) {
    const graze = (z: number, delay = 0, y = .205, vz = -1) => {
      const ball: Ball = { position: v(.06, side * y, z), velocity: v(-10, 0, vz), spin: v() }
      advance(ball, { surface: 'dry', wind: v() }, delay)
      return stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    }
    const pass = graze(.124)
    assert.deepEqual(pass.contacts.map(c => c.kind), ['touch'])
    const { fraction, incident } = pass.contacts[0]
    assert(fraction * DT > .0039 && fraction * DT < .004)
    assert(incident.position.z <= bootHeight && incident.position.z > bootHeight - 1e-8)
    assert(Math.hypot(incident.position.x, incident.position.y) <= contactDistance)
    assert(pass.ball.velocity.y * side > 0)
    assert.equal(graze(.124, .004).contacts[0].fraction, 0)
    assert.equal(graze(.119).contacts.length, 1)
    assert.equal(graze(.127).contacts.length, 0) // Low enough only after closest approach.
    assert.equal(graze(.124, 0, .211).contacts.length, 0)
    assert.equal(graze(.124, 0, .205, 1).contacts.length, 0)
  }
})

test('a spinning flight can graze the boot between two clear endpoints', () => {
  const graze = (y: number, delay = 0) => {
    const ball = { position: v(.06, y, .118), velocity: v(-10, 0, -1), spin: v(0, 0, -35) }
    advance(ball, { surface: 'dry', wind: v() }, delay)
    const { contacts } = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    return contacts.map(c => delay + c.fraction * DT)
  }
  const [hit] = graze(.20997)
  assert(hit > .0058 && hit < .006)
  assert(Math.abs(graze(.20997, .002)[0] - hit) < 1e-6)
  assert.deepEqual(graze(.20998), [])
})

test('a boot beyond the goal or post cannot block a shot during an early part of the step', () => {
  for (const [x, y] of [[16.11, 0], [15.84, 2.05]]) {
    const ball = { position: v(x - .04, y), velocity: v(12), spin: v() }
    const foot = { ...boot, x: x + contactDistance + .00001, y }
    const out = stepBall(ball, [player], [hold], { start: [foot], end: [foot], spent: new Set() }, 0)
    assert.equal(out.contacts.length, 0)
    if (y) assert.equal(out.frameHits?.[0].part, 'post')
    else assert.equal(out.exit?.kind, 'goal')
  }
})

test('matching prepared and swept speeds preserve the same strike across the pitch', () => {
  for (const x of [0, 1, 4, -5]) {
    const a = { ...boot, x }
    const b = { ...a, x: x + 3 * DT, swing: 3 }
    const ball = { position: v(x + .22), velocity: v(), spin: v() }
    const out = stepBall(ball, [player], [{ ...hold, swing: 3 }], { start: [a], end: [b], spent: new Set() }, 0)
    assert.deepEqual(out.contacts.map(c => c.kind), ['strike'])
  }
})

test('a downward crossing over the boot top gives one upward impulse and a clear miss gives none', () => {
  for (const x of [0, -.08, .08, -.211, .211]) {
    const ball = { position: v(x, 0, .124), velocity: v(0, 0, -1), spin: v() }
    const out = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    if (Math.abs(x) > contactDistance) {
      assert.equal(out.contacts.length, 0)
      continue
    }
    assert.deepEqual(out.contacts.map(c => c.kind), ['touch'])
    assert(out.ball.velocity.z > 0 && out.ball.position.z > bootHeight)
    assert.equal(out.ball.velocity.x, 0)
  }
  for (const [x, velocity] of [[0, v(0, 0, 1)], [contactDistance, v(1)] ] as const) {
    const ball = { position: v(x, 0, bootHeight), velocity, spin: v() }
    const out = stepBall(ball, [player], [hold], { start: [boot], end: [boot], spent: new Set() }, 0)
    assert.equal(out.contacts.length, 0)
  }
})

test('a small return settles on top without repeated kicks and drops when the foot leaves', () => {
  for (const x of [0, .08]) {
    let ball = { position: v(x, 0, .124), velocity: v(0, 0, -1), spin: v() }
    let contacts = 0
    const ankles = new Map(), spent = new Set<number>()
    for (let i = 0; i < 24; i++) {
      const end = [boot]
      const out = stepBall(ball, [player], [hold], { start: [boot], end, spent, ankles }, 0)
      contacts += out.contacts.length
      ball = out.ball
      yieldToBall(ankles, end, ball)
      assert.equal(ankles.size, 0)
    }
    assert.equal(contacts, 2)
    assert.equal(ball.position.z, bootHeight)
    assert.equal(ball.velocity.z, 0)
    const released = stepBall(ball, [player], [hold], { start: [boot], end: [{ ...boot, x: -.12 }], spent }, 0)
    assert.equal(released.contacts.length, 0)
    assert(released.ball.velocity.z < 0 && released.ball.position.z < bootHeight)
  }
})
