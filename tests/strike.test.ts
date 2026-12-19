import assert from 'node:assert/strict'
import test from 'node:test'
import { strike, contactNormal } from '../src/physics/strike.ts'
import { RADIUS, type Ball, type Swing, type Vec } from '../src/physics/types.ts'

const straight: Swing = { speed: 20, azimuth: 0, elevation: 0, side: 0, height: 0 }
const zero = { x: 0, y: 0, z: 0 }
function ball(): Ball {
  return { position: { ...zero }, velocity: { ...zero }, spin: { ...zero } }
}
const length = (v: Vec) => Math.hypot(v.x, v.y, v.z)
function close(a: number, b: number) { assert.ok(Math.abs(a - b) < 1e-9, a + ' vs ' + b) }

test('centred impact follows the sweep in 3D and adds no rotation', () => {
  const b = ball()
  b.position.z = 0.5
  assert.ok(strike(b, { ...straight, azimuth: 90, elevation: 30 }))
  assert.equal(b.position.z, 0.5)
  const speed = length(b.velocity)
  assert.ok(speed > 0 && speed < 2 * straight.speed)
  close(b.velocity.x, 0)
  close(b.velocity.y, speed * Math.sqrt(3) / 2)
  close(b.velocity.z, speed / 2)
  close(length(b.spin), 0)
})

test('geometric misses and separating contact leave every field intact', () => {
  const b = ball()
  b.spin.y = 8
  const initial = structuredClone(b)
  for (const swing of [{ ...straight, height: RADIUS }, { ...straight, side: 0.08, height: -0.08 }]) {
    assert.equal(contactNormal(swing), null)
    assert.equal(strike(b, swing), false)
  }
  assert.deepEqual(b, initial)
  b.velocity.x = 21
  const moving = structuredClone(b)
  assert.equal(strike(b, straight), false)
  assert.deepEqual(b, moving)
})

test('low contact lifts with backspin, high contact drives down before turf response', () => {
  const low = ball(), high = ball()
  assert.ok(strike(low, { ...straight, height: -0.04 }))
  assert.ok(strike(high, { ...straight, height: 0.04 }))
  assert.ok(low.velocity.z > 0 && low.spin.y < 0)
  close(low.velocity.z, -high.velocity.z)
  close(low.spin.y, -high.spin.y)
})

test('glancing contact limits friction and spins away from the lateral offset', () => {
  const b = ball()
  const swing = { ...straight, side: 0.99 * RADIUS }
  const n = contactNormal(swing)!
  close(length(n), 1)
  close(n.y, -swing.side / RADIUS)
  assert.ok(strike(b, swing))
  assert.ok(b.velocity.y < 0 && b.spin.z < 0)
  const normalSpeed = b.velocity.x*n.x + b.velocity.y*n.y
  const tangentSpeed = Math.abs(b.velocity.x*n.y - b.velocity.y*n.x)
  assert.ok(tangentSpeed > 0 && tangentSpeed < normalSpeed)
})

test('surface speed includes prior rotation and translation', () => {
  const b = ball()
  b.spin.z = 30
  b.velocity.x = -5
  const foot = { ...straight, speed: 0 }
  assert.ok(strike(b, foot))
  assert.ok(b.velocity.x > 0 && b.velocity.y > 0)
  assert.ok(b.spin.z > 0 && b.spin.z < 30)
  const rolling = ball()
  rolling.spin.z = 30
  rolling.velocity.y = 30 * RADIUS
  assert.ok(strike(rolling, straight))
  close(rolling.spin.z, 30)
  close(rolling.velocity.y, 30 * RADIUS)
})
