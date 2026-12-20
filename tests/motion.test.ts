import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, spinDecay } from '../src/physics/motion.ts'
import { DT, GRAVITY, RADIUS, type Ball, type Environment } from '../src/physics/types.ts'

const dry: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
function shot(speed = 0, up = 0, top = 0, side = 0): Ball {
  return {
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: speed, y: 0, z: up },
    spin: { x: 0, y: top, z: side },
  }
}
function energy({ position, velocity: v, spin: w }: Ball) {
  return GRAVITY * position.z + (v.x ** 2 + v.y ** 2 + v.z ** 2) / 2
    + RADIUS ** 2 * (w.x ** 2 + w.y ** 2 + w.z ** 2) / 3
}

test('a ground pass slips into rolling contact and stops sooner on slow turf', () => {
  const ranges = (['slow','dry','slick'] as const).map(surface => {
    const b = shot(12)
    const env = { ...dry, surface }
    let rolled = false
    for (let i = 1; i <= 15 / DT && b.velocity.x > 0; i++) {
      const prev = b.velocity.x
      assert.equal(advance(b, env), false)
      assert.ok(b.velocity.x >= 0 && b.velocity.x <= prev)
      if (i === 1) assert.ok(b.spin.y > 0 && RADIUS * b.spin.y < b.velocity.x)
      if (b.velocity.x > 0 && Math.abs(b.spin.y * RADIUS - b.velocity.x) < 1e-9) rolled = true
    }
    assert.ok(rolled)
    assert.equal(b.velocity.x, 0)
    assert.equal(b.position.z, 0)
    return b.position.x
  })
  assert.ok(ranges[0] < ranges[1] && ranges[1] < ranges[2])
})

test('vertical drop rebounds in the remaining fraction of a tick, then settles', () => {
  const b = shot(0, -4)
  b.position.z = 4 * DT / 2
  assert.ok(advance(b, dry))
  assert.ok(b.position.z > 0 && b.position.z < 4 * DT / 2)
  assert.ok(b.velocity.z > 0 && b.velocity.z < 4)
  for (let i = 0; i < 4 / DT && energy(b) > 0; i++) advance(b, dry)
  assert.deepEqual(b, shot())
})

test('side spin bends symmetrically, topspin dips and crosswind moves airborne balls only', () => {
  function fly(top: number, side: number, wind = 0) {
    const b = shot(24, 12, top, side)
    const env = { ...dry, wind: { ...dry.wind, y: wind } }
    for (let i = 0; i < 0.75 / DT; i++) advance(b, env)
    return b
  }
  const left = fly(0, 50), right = fly(0, -50)
  assert.ok(left.position.y > 0 && left.position.y === -right.position.y)
  assert.equal(left.position.x, right.position.x)
  assert.ok(left.spin.z > 0 && left.spin.z < 50)
  assert.ok(fly(50, 0).position.z < fly(0, 0).position.z)
  assert.ok(fly(0, 0, 10).position.y > 0)
  const b = shot()
  advance(b, { ...dry, wind: { x: 10, y: 4, z: 0 } })
  assert.deepEqual(b, shot())
})

test('still air never adds energy and even heavily spinning shots come to rest', () => {
  for (const b of [shot(35, 18, -80, 150), shot(25, 4, 110, -65), shot(5, 0, -130)]) {
    let previous = energy(b)
    for (let i = 0; i < 30 / DT && previous > 0; i++) {
      advance(b, dry)
      const current = energy(b)
      assert.ok(b.position.z >= 0 && current <= previous + 1e-10)
      previous = current
    }
    assert.equal(previous, 0)
  }
})

test('backspin cannot hide a descending turf crossing within a tick', () => {
  // Strong lift reverses a shallow descent before the end of this tick.
  const grazing = shot(35, -0.025, -100)
  grazing.position.z = 0.00002
  assert.ok(advance(grazing, dry))
  assert.equal(grazing.position.z, 0)
  assert.equal(grazing.velocity.z, 0)

  const clear = shot(35, -0.025, -100)
  clear.position.z = 0.001
  assert.equal(advance(clear, dry), false)
  assert.ok(clear.position.z > 0.001)
})

test('spin decay stays on the physical curve across fractional steps', () => {
  for (const rate of [.12, 2.4]) for (let i = 0; i <= 1024; i++) {
    const h = DT * i / 1024
    assert(Math.abs(spinDecay(rate, h) - Math.exp(-rate * h)) <= Number.EPSILON)
  }
  assert.equal(spinDecay(2.4, 1), Math.exp(-2.4))
})

test('a partial flight preserves spin across Node and browser replays', () => {
  // This flight interval ended in a landing. Native exp differed by one
  // bit between Node and Chrome, and the next recovery diverged.
  const interval = .0033357855024626977
  const ball = shot(1, 0, 1, -1)
  ball.position.z = 1
  advance(ball, dry, interval)
  // Reference rounded from exp(-.12 * interval) at 28 decimal digits.
  assert.equal(ball.spin.y, .9995997858467628)
  assert.equal(ball.spin.z, -ball.spin.y)
})
