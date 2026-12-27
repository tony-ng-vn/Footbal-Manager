import test from 'node:test'
import assert from 'node:assert/strict'
import { forecastKicks } from '../src/small-match/rules/contact.ts'
import { forecastRelease } from '../src/small-match/player.ts'
import { DT, dryPitch, copyBall } from '../src/physics/types.ts'
import { advance } from '../src/small-match/turf.ts'
import { arrival, gradedPassSwing, passClock, passTime } from '../src/small-match/perception/reach.ts'
import { field, outfield, resolvePhysical, type Runner } from '../src/small-match/model.ts'

const player: Runner = { id: 'a', team: 0, number: 8, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
const kick = { action: 'pass' as const, aim: { x: 8, y: 0 }, swing: 7, reason: 'Play forward' }

test('a sideways sprint takes longer to line up than a stationary approach', () => {
  const ready = forecastRelease(player, ball, kick)
  assert.ok(ready)
  for (const vy of [-4, 4]) {
    const moving = forecastRelease({ ...player, vy }, ball, kick)
    assert.ok(moving && moving.delay > ready.delay)
  }
})

test('the forecast follows a rolling ball without moving the real player or ball', () => {
  const rolling = { ...ball, vx: 1 }
  const before = structuredClone({ player, rolling, kick })
  const release = forecastRelease(player, rolling, kick)
  assert.ok(release && release.point.x > rolling.x)
  assert.deepEqual({ player, rolling, kick }, before)
  assert.deepEqual(forecastRelease(player, rolling, kick), release)
})

test('a ball leaving the pitch before the approach has no forecast strike', () => {
  const pitch = { length: 105, width: 68, goalHeight: 2.44, goalWidth: 7.32 }
  assert.equal(forecastRelease({ ...player, y: 33 }, { ...ball, y: 33.99, vy: 10 }, kick, { pitch }), undefined)
})

test('one kick forecast cannot change the next approach or its launch', () => {
  const shot = { position: { x: 0, y: -0, z: 0 }, velocity: { x: 1, y: -0, z: 0 }, spin: { x: -0, y: 0, z: 0 } }
  const initial = copyBall(shot)
  const predict = forecastKicks(shot, true)
  shot.velocity.x = 0
  const drive = { ...kick, facing: 0, target: kick.aim }
  for (const x of [-1, -.6, -1]) {
    const self = { ...player, x }
    const expected = forecastKicks(initial)(self, undefined, {}, 30, true, () => drive)
    const actual = predict(self, undefined, {}, 30, true, () => drive)
    assert(actual)
    assert.deepEqual(actual, expected)
    actual.launch.velocity.x = 0
    actual.point.y = 3
  }
})

test('a shared approach still checks the posts and goal line before the next tick', () => {
  const shot = { position: { x: 15.5, y: 2.05, z: 0 }, velocity: { x: 32, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 } }
  const predict = forecastKicks(shot, true)
  function track(pitch: typeof field) {
    const seen: number[] = []
    predict(player, undefined, { pitch }, 3, false, (_player, _tick, x) => {
      seen.push(x)
      return { action: 'hold', target: player, facing: 0, swing: 0, reason: 'Wait' }
    })
    return seen
  }
  const free = track({ ...field, length: 48 })
  assert(free[2] > free[1])
  const rebound = track(field)
  assert(rebound[2] < rebound[1])
  assert.deepEqual(track({ ...field, goalWidth: 6 }), [15.5])
  assert.deepEqual(track({ ...field, length: 48 }), free)
})

test('a pass already winding up can deliver more power at the same contact', () => {
  const running = { ...player, x: -.7, vx: 2 }
  const foot = { x: -.3, y: 0, phase: 0, plant: -1 as const, swing: 5, preparationSteps: 28 }
  const saved = { ...foot }
  const fresh = forecastRelease(running, ball, kick)
  const prepared = forecastRelease(running, ball, kick, {}, foot)
  assert.ok(fresh && prepared)
  assert.equal(prepared.delay, fresh.delay)
  assert.ok(fresh.swing < prepared.swing)
  assert.equal(prepared.swing, kick.swing)
  assert.deepEqual(foot, saved)
})

test('the same physical limits affect the race and the actual forecast impact', () => {
  const stronger = { ...player, physical: resolvePhysical({ speed: 8, swingSpeed: 15 }) }
  assert(arrival(stronger, kick.aim) < arrival(player, kick.aim))
  const drive = { ...kick, swing: 15 }
  const foot = { x: -.2, y: 0, phase: 0, plant: -1 as const, swing: 12, preparationSteps: 30 }
  const normal = forecastRelease({ ...player, x: -.6 }, ball, drive, {}, foot)
  const faster = forecastRelease({ ...stronger, x: -.6 }, ball, drive, {}, foot)
  assert(normal && faster)
  assert.equal(normal.swing, 12)
  assert(faster.swing > normal.swing)
  assert(faster.launch.velocity.x > normal.launch.velocity.x)
})

test('a firm pass is timed from its actual launch, including a shorter query after a longer one', () => {
  const swing = gradedPassSwing(32)
  assert.equal(swing, outfield.passSpeed)
  assert(gradedPassSwing(8) < gradedPassSwing(18) && gradedPassSwing(18) < swing)
  const foot = { x: -.2, y: 0, phase: 0, plant: -1 as const, swing, preparationSteps: 50 }
  const release = forecastRelease({ ...player, x: -.6, physical: outfield }, ball, { ...kick, swing }, {}, foot)
  assert(release && release.swing === swing)
  const original = copyBall(release.launch)
  const clock = passClock(release.launch, swing)
  const long = clock(25)
  assert(Math.abs(long - passTime(25, swing)) > .05)
  const travelling = copyBall(original)
  for (let step = 1; step <= 120; step++) {
    advance(travelling, dryPitch)
    if (step % 30 === 0) assert(Math.abs(clock(travelling.position.x - original.position.x) - step * DT) < 1e-9)
  }
  assert.equal(clock(25), long)
  assert.deepEqual(release.launch, original)
})
