import assert from 'node:assert/strict'
import test from 'node:test'
import { DT, MASS, RADIUS, type Environment } from '../src/physics/types.ts'
import { advance } from '../src/small-match/turf.ts'

const pitch: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }

function travel(speed: number, spin: number, steps: number[]) {
  const ball = { position: { x: 0, y: 0, z: 0 }, velocity: { x: speed, y: 0, z: 0 },
    spin: { x: 0, y: spin, z: 0 } }
  for (let i = 0; i < 20 / DT && ball.velocity.x > 0; i++) {
    for (const h of steps) advance(ball, pitch, h)
  }
  assert.equal(ball.velocity.x, 0)
  assert.equal(ball.spin.y, 0)
  return ball.position.x
}

test('a rolling ball dissipates throughout the step, including partial steps to rest', () => {
  // Integrate v dv/dx = -a - b v² for a rolling thin shell.
  const b = .5 * 1.225 * Math.PI * RADIUS ** 2 * .24 / MASS / (1 + 2 / 3)
  for (const speed of [8, .001]) {
    const range = Math.log1p(b * speed ** 2 / 1.05) / (2 * b)
    assert.ok(Math.abs(travel(speed, speed / RADIUS, [DT]) - range) < 1e-5 * range)
  }
})

test('splitting a free interval barely changes where an initially sliding pass stops', () => {
  const full = travel(12, 0, [DT])
  const split = travel(12, 0, [.37 * DT, .63 * DT])
  assert.ok(Math.abs(full - split) < .0001)
})
