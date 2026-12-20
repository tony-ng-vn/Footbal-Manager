import assert from 'node:assert/strict'
import { test } from 'node:test'
import { opening, play } from './drill.ts'
import { full, track, fixed, random } from './attention.ts'

test('replay is repeatable and recording cannot affect a contact', () => {
  const world = opening(47000001)
  const copy = structuredClone(world)
  const a = play(world, random(19), { record: true })
  assert.deepEqual(a, play(world, random(19), { record: true }))
  assert.deepEqual(a.outcome, play(world, random(19)).outcome)
  assert.deepEqual(world, copy)
  assert.ok(a.outcome.kick !== null && a.outcome.kick > .05)
  assert.ok(a.frames.some(f => f.ball.x > a.frames[0].ball.x + 2))
})

test('gaze cannot change physics directly, even when tracking a moving ball', () => {
  for (let seed = 47000001; seed <= 47000008; seed++) {
    const a = play(opening(seed), full, { record: true })
    const b = play(opening(seed), { ...full, decide: fixed.decide }, { record: true })
    assert.deepEqual(a.frames.map(f => f.players), b.frames.map(f => f.players))
    assert.deepEqual(a.frames.map(f => f.ball), b.frames.map(f => f.ball))
    assert.deepEqual(a.events, b.events)
  }
})

test('changing an unseen defender cannot change the plan before evidence arrives', () => {
  const a = opening(47000023), b = structuredClone(a)
  for (const [i, s] of [a, b].entries()) {
    s.defender.x = s.receiver.x + 4
    s.defender.y = s.receiver.y + (i ? 2 : -2)
  }
  const prefix = (world: typeof a) => play(world, track, { record: true }).frames.slice(0, 6)
    .map(f => [f.mind, f.intent, f.look])
  assert.deepEqual(prefix(a), prefix(b))
})

test('only a sighted opponent can change the pressure response, with identical kick physics', () => {
  let changed = 0
  for (let i = 0; i < 24; i++) {
    const start = opening(47000000 + i)
    const a = play(start, fixed, { record: true })
    const b = play(start, fixed, { record: true, response: { offset: 0 } })
    assert.equal(a.outcome.kick, b.outcome.kick)
    assert.equal(a.events[0].speed, b.events[0].speed)
    const at = a.frames.findIndex((f, j) => f.intent.target.y !== b.frames[j]?.intent.target.y)
    if (at < 0) continue
    assert.ok(a.frames[at].mind.defender)
    assert.ok(at / 20 < (a.outcome.touch ?? Infinity))
    assert.notDeepEqual(a.frames[at + 1].players[1], b.frames[at + 1].players[1])
    changed++
  }
  assert.ok(changed > 0)
})
