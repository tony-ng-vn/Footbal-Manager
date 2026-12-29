import { strict as assert } from 'node:assert'
import test from 'node:test'
import { sin, cos, atan2 } from '../src/small-match/angles.ts'
import { finish, play, recordView, trackBall, watch, watchForView } from '../src/small-match/index.ts'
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

test('playback keeps private ball memory and visible shirts in observation order', () => {
  const options = { attention: trackBall }
  const full = watch(43, 6, options)
  const view = watchForView(43, 6, options)
  assert.equal(view.frames.length, full.frames.length)
  assert.deepEqual(view.events, full.events)
  assert.deepEqual(view.frameHits, full.frameHits)
  let sawMemory = false, sawGroup = false
  for (const [tick, { beliefs, ...frame }] of view.frames.entries()) {
    const { beliefs: expected, ...original } = full.frames[tick]
    assert.deepEqual(frame, original)
    assert.equal(beliefs.length, expected.length)
    for (const [i, b] of expected.entries()) {
      const visible = b.others.filter(p => p.age === 0)
      if (visible.length < b.others.length) sawMemory = true
      if (visible.filter(p => p.team !== b.self.team).length >= 2) sawGroup = true
      assert.deepEqual(beliefs[i], {
        self: { id: b.self.id }, gaze: b.gaze, ball: b.ball, restart: b.restart,
        recovering: b.recovering, restrictedPlayer: b.restrictedPlayer,
        others: visible.map(p => ({ team: p.team, number: p.number, age: 0 })),
      })
    }
  }
  assert.ok(sawMemory && sawGroup)
})

test('only frozen viewer labels are shared within a replay', () => {
  const { frames } = watchForView(2, 1)
  const [first, other] = frames[0].beliefs
  const again = frames.slice(1).map(f => f.beliefs[0]).find(b => b.others === first.others)
  assert.ok(again && first.others.length)
  assert.equal(first.self, again.self)
  assert.ok(Object.isFrozen(first.self) && Object.isFrozen(first.others) && first.others.every(Object.isFrozen))
  const saved = structuredClone(other)
  first.ball!.x += 1
  first.restart!.spot.x += 1
  assert.deepEqual(other, saved)
  const fresh = watchForView(2, 0).frames[0].beliefs[0]
  assert.notEqual(first.self, fresh.self)
  assert.notEqual(first.others, fresh.others)
})

test('finishing a partial view continues the same decisions without replaying kickoff', () => {
  const ticks: number[] = []
  const recording = recordView(43, 2, { attention(view, action) {
    ticks.push(view.tick)
    return trackBall(view, action)
  } })
  for (let i = 0; i < 8; i++) assert.equal(recording.next().done, false)
  assert.equal(ticks.length, 8 * 6)
  const replay = finish(recording)
  assert.deepEqual(ticks, replay.frames.flatMap(frame => frame.players.map(() => frame.tick)))
  assert.deepEqual(replay, watchForView(43, 2, { attention: trackBall }))
})

test('attention cannot rewrite sightings during a decision or after replay', () => {
  for (const record of [watch, watchForView]) {
    const expected = record(2, 1, { attention: trackBall })
    const seen: Belief[] = []
    const replay = record(2, 1, { attention(view, action) {
      const bearing = trackBall(view, action)
      seen.push(view)
      view.tick = 0
      if (view.ball) view.ball.x -= view.self.x
      return bearing
    } })
    assert.equal(replay.frames[0].beliefs.length, 6)
    changeKickoff(seen[0])
    assert.deepEqual(replay, expected)
  }
})

test('portable headings preserve unit geometry across turns and all quadrants', () => {
  for (let i = -2048; i <= 2048; i++) {
    const angle = i * Math.PI / 16
    const x = cos(angle), y = sin(angle)
    assert.ok(Math.abs(x - Math.cos(angle)) < 1e-13 && Math.abs(y - Math.sin(angle)) < 1e-13)
    assert.ok(Math.abs(x*x + y*y - 1) < 1e-14)
    assert.ok(Math.abs(atan2(y, x) - Math.atan2(y, x)) < 1e-14)
  }
  for (const x of [0, -0, 1, -1]) for (const y of [0, -0]) assert.equal(atan2(y, x), Math.atan2(y, x))
})
