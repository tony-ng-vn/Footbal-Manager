import { test } from 'node:test'
import assert from 'node:assert/strict'
import { capture, glance, memory, normal, type Scene } from './perception.ts'

function scene(): Scene {
  return {
    ball: { x: -8.015, y: 0 }, passer: { x: -9, y: 0 }, defender: { x: 2, y: 1 },
    self: { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI },
  }
}

test('two different blind sides are indistinguishable and sightings are detached', () => {
  const a = scene(), b = scene()
  b.defender = { x: 3, y: -4 }
  Object.assign(a.ball, { vx: 400, spin: 123 })
  const first = capture(a, Math.PI, normal)
  assert.equal(first.defender, undefined)
  assert.deepEqual(first, capture(b, Math.PI, normal))
  a.ball.x = 5
  a.self.y = 10
  assert.deepEqual(first, capture(b, Math.PI, normal))
})

test('gaze has a finite turn rate, a coarse periphery and a blind region', () => {
  const a = scene()
  const gaze = glance(Math.PI, Math.PI, 1, normal)
  assert.ok(gaze > Math.PI && gaze - Math.PI < .5)
  const middle = capture(a, Math.PI + 1, normal)
  assert.equal(middle.ball?.zone, 'edge')
  assert.notEqual(middle.ball?.x, capture(a, Math.PI, normal).ball?.x)
  const far = capture(a, Math.PI - 1.8, normal)
  assert.equal(far.ball, undefined)
  assert.ok(far.defender)
  assert.equal(capture(a, Math.PI, normal).defender, undefined)
})

test('lost tracks coast from the last two samples, become uncertain and expire', () => {
  const a = scene(), remember = memory()
  const look = (tick: number, yaw: number) => remember(tick, capture(a, yaw, normal))
  look(0, Math.PI)
  a.ball.x += .5
  const last = look(1, Math.PI).ball!
  a.ball.x = 200
  const older = look(4, 1.4).ball!
  assert.equal(older.seen.x, last.x)
  assert.ok(older.x > last.x && older.x < last.x + 1.6)
  assert.ok(older.uncertainty > last.uncertainty)
  assert.equal(older.age, .15)
  older.seen.x = -500
  assert.equal(look(5, 1.4).ball?.seen.x, last.x)
  assert.equal(look(50, 1.4).ball, undefined)
})

test('a coarse reading consistent with a focused track cannot create a sharp swerve', () => {
  const see = memory()
  const s = scene()
  s.ball = { x: -8, y: .095 }
  see(0, capture(s, Math.PI, normal))
  s.ball = { x: -7.5, y: .1 }
  see(1, capture(s, Math.PI, normal))
  s.ball = { x: -7.005, y: .105 }
  const ball = see(2, capture(s, Math.PI + 1, normal)).ball!
  assert.equal(ball.seen.zone, 'edge')
  assert.ok(Math.abs(ball.vy - .1) < .2)
  assert.ok(Math.abs(ball.y - .105) < .03)
  assert.ok(ball.uncertainty > .005)
})

test('delayed vision keeps original timestamps and current self motion without future sightings', () => {
  const s = scene(), remember = memory(2)
  const get = (tick: number, angle: number) => remember(tick, capture(s, angle, normal))
  assert.ok(get(0, Math.PI).ball)
  const one = get(1, 0)
  assert.equal(one.defender, undefined)
  assert.equal(one.ball?.age, .05)
  s.defender.x = 15
  s.self.x = .1
  assert.equal(get(2, Math.PI).defender, undefined)
  const three = get(3, Math.PI)
  assert.equal(three.defender?.seen.x, 2)
  assert.equal(three.defender?.age, .1)
  assert.equal(three.self.x, .1)
  assert.equal(three.gaze, Math.PI)
})
