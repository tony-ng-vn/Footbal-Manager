import assert from 'node:assert/strict'
import test from 'node:test'
import { BallReplay } from '../src/ball-replay.ts'
import { magnitude, presets, record } from '../src/physics/shot.ts'
import { DT, type Environment } from '../src/physics/types.ts'

const dry: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }

test('pause, slow motion, seek and replay yield the same sampled ball across render rates', () => {
  const shot = record(presets.Bending, dry)
  const clock = new BallReplay(shot)
  clock.play()
  for (let i = 0; i < 144; i++) clock.advance(1 / 144)
  const frame = record(presets.Bending, dry).frames[1 / DT]
  assert.deepEqual(clock.frame, frame)
  clock.pause()
  clock.advance(10)
  assert.deepEqual(clock.frame, frame)
  clock.seek(-1)
  clock.play()
  for (let i = 0; i < 120; i++) clock.advance(.25 / 30)
  assert.deepEqual(clock.frame, frame)
  clock.advance(30)
  assert.ok(clock.paused)
  assert.equal(clock.frame, shot.frames.at(-1))
  clock.play()
  assert.equal(clock.frame, shot.frames[0])
  clock.seek(1 / DT)
  assert.ok(clock.paused)
  assert.deepEqual(clock.frame, frame)
})

test('a miss has one stationary frame and cannot start playback', () => {
  const clock = new BallReplay(record({ ...presets.Lofted, side: .12 }, dry))
  assert.equal(clock.shot.end, 'Miss')
  clock.play()
  clock.advance(1)
  clock.seek(1)
  assert.equal(clock.cursor, 0)
  assert.ok(clock.paused)
  assert.equal(magnitude(clock.frame.velocity) + magnitude(clock.frame.spin), 0)
})
