import assert from 'node:assert/strict'
import test from 'node:test'
import { Playback } from '../src/playback.ts'
import { TICK_HZ, type Frame, type Scenario } from '../src/types.ts'

const fixture: Scenario = { id: 'A', name: 'Test', description: '', viewWidth: 40 }
const sample = (scenario: Scenario, tick: number, seed: number): Frame => ({
  tick,
  players: [{
    id: scenario.id, team: 0, number: 9, keeper: false,
    x: tick, y: -tick, facing: (tick % 2 ? -1 : 1) * (Math.PI - 0.1),
  }],
  ball: { x: seed + tick, y: 2 * tick, z: 4 * tick },
})

test('the same elapsed time produces the same tick at different display rates', () => {
  for (const speed of [0.25, 1, 1.5, 8]) {
    for (const fps of [24, 30, 60, 144]) {
      const clock = new Playback(fixture, 42, sample)
      clock.setSpeed(speed)
      for (let i = 0; i < fps * 60; i++) clock.advance(1000 / fps)
      assert.equal(clock.tick, 60 * TICK_HZ * speed)
    }
  }
})

test('pause preserves partial time, step lands on a tick and restart preserves controls', () => {
  const clock = new Playback(fixture, 42, sample)
  clock.advance(25)
  clock.setPaused(true)
  clock.advance(300)
  assert.equal(clock.tick, 0)
  clock.setPaused(false)
  clock.setSpeed(2)
  clock.advance(12.5)
  assert.equal(clock.tick, 1)
  clock.advance(5)
  clock.step()
  assert.equal(clock.tick, 2)
  assert.deepEqual(clock.interpolated(), clock.snapshot())
  clock.step(4)
  assert.equal(clock.tick, 6)
  const other = { ...fixture, id: 'B' }
  clock.restart(other, 113)
  assert.equal(clock.speed, 2)
  assert.equal(clock.paused, true)
  assert.equal(clock.seed, 113)
  assert.equal(clock.scenario.id, 'B')
  assert.deepEqual(clock.snapshot(), sample(other, 0, 113))
})

test('interpolation follows the short arc and never edits a sampled frame', () => {
  const initial = sample(fixture, 0, 42)
  const clock = new Playback(fixture, 42, (s, i, seed) => i ? sample(s, i, seed) : initial)
  clock.advance(25)
  const view = clock.interpolated()
  assert.deepEqual(view.ball, { x: 42.5, y: 1, z: 2 })
  const player = view.players[0]!
  assert.equal(player.x, 0.5)
  assert.equal(player.y, -0.5)
  assert.ok(Math.abs(player.facing - Math.PI) < 1e-10)
  clock.snapshot().players[0]!.x = 999
  assert.deepEqual(initial, sample(fixture, 0, 42))
})

test('invalid inputs leave playback unchanged', () => {
  const clock = new Playback(fixture, 42, sample)
  for (const speed of [0, 9, NaN]) assert.throws(() => clock.setSpeed(speed), RangeError)
  for (const ms of [-1, Infinity]) assert.throws(() => clock.advance(ms), RangeError)
  assert.throws(() => clock.step(0.5), RangeError)
  assert.equal(clock.paused, false)
  assert.equal(clock.speed, 1)
  assert.equal(clock.tick, 0)
})
