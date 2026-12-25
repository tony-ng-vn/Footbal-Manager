import { strict as assert } from 'node:assert'
import test from 'node:test'
import { play, watch } from '../src/small-match/index.ts'
import type { Belief } from '../src/small-match/model.ts'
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
  const plain = play(2, 4)
  assert.deepEqual({...replay, frames}, plain)

  const [opening, next] = replay.frames
  const saved = structuredClone(next.beliefs)
  changeKickoff(opening.beliefs[0])
  assert.deepEqual(next.beliefs, saved)
  assert.deepEqual(frames[0], plain.frames[0])
})

function changeKickoff(view: Belief) {
  view.self.x += 1
  view.others[0].x += 1
  view.restart!.spot.x += 1
  view.ball!.x += 1
}

test('an attention policy cannot rewrite a recorded sighting it retained', () => {
  const seen: Belief[] = []
  const replay = watch(2, 1, { attention(view) {
    seen.push(view)
    return view.self.facing
  } })
  const opening = replay.frames[0].beliefs
  const saved = structuredClone(opening)
  changeKickoff(seen[0])
  assert.deepEqual(opening, saved)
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
