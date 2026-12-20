import { strict as assert } from 'node:assert'
import test from 'node:test'
import { play, watch } from '../src/small-match/index.ts'
import { TICK_HZ } from '../src/types.ts'

test('the spectator can inspect six separate memories without changing any play', () => {
  const replay = watch(2, 4)
  assert.equal(replay.frames.length, 4 * TICK_HZ + 1)
  assert.ok(replay.events.some(e => e.kind === 'strike'))
  let partial = false
  for (const {players, tick, beliefs} of replay.frames) {
    assert.deepEqual(beliefs.map(b => b.self.id), players.map(p => p.id))
    assert.ok(beliefs.every(b => b.tick === tick))
    if (beliefs.some(b => b.others.length < players.length - 1)) partial = true
  }
  assert.ok(partial)
  const frames = replay.frames.map(({beliefs, ...frame}) => frame)
  assert.deepEqual({...replay, frames}, play(2, 4))
})

test('portable headings preserve unit geometry across turns and all quadrants', async () => {
  const { sin, cos, atan2 } = await import('../src/small-match/angles.ts')
  for (let i = -2048; i <= 2048; i++) {
    const angle = i * Math.PI / 16
    const x = cos(angle), y = sin(angle)
    assert.ok(Math.abs(x - Math.cos(angle)) < 1e-13 && Math.abs(y - Math.sin(angle)) < 1e-13)
    assert.ok(Math.abs(x*x + y*y - 1) < 1e-14)
    assert.ok(Math.abs(atan2(y, x) - Math.atan2(y, x)) < 1e-14)
  }
  for (const x of [0, -0, 1, -1]) for (const y of [0, -0]) assert.equal(atan2(y, x), Math.atan2(y, x))
})
