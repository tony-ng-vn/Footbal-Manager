import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICK_HZ } from '../../src/types.ts'
import { decisionTicks, observeOpening, opening, play } from './drill.ts'
import { full, track, fixed, random, twoLooks } from './attention.ts'

test('replay is repeatable and recording cannot affect a contact', () => {
  const world = opening(47000001)
  const copy = structuredClone(world)
  const a = play(world, random(19), { record: true })
  assert.deepEqual(a, play(world, random(19), { record: true }))
  assert.deepEqual(a.outcome, play(world, random(19)).outcome)
  assert.deepEqual(play(world, random(19), { record: { throughTick: decisionTicks } }),
    { ...a, frames: a.frames.slice(0, decisionTicks + 1) })
  assert.deepEqual(world, copy)
  assert.ok(a.outcome.kick !== null && a.outcome.kick > .05)
  assert.ok(a.frames.some(f => f.ball.x > a.frames[0].ball.x + 2))
})

test('an opening includes the last scan onset and decision without playing on', () => {
  const start = opening(47000001), actor = twoLooks(4)
  const { frames, outcome } = play(start, actor, { record: true })
  const { at, side } = outcome.scans[0]
  const onsetTick = Math.round(at * TICK_HZ)
  assert.deepEqual(observeOpening(start, actor, onsetTick).onsets, [{ at, side }])

  const last = 4 * decisionTicks
  const decisions: number[] = []
  const observed = observeOpening(start, { decide(mind, i) {
    decisions.push(i)
    return actor.decide(mind, i)
  } }, last)
  assert.deepEqual(decisions, [0, 1, 2, 3, 4])
  assert.equal(observed.frames[last].look, -1)
  assert.deepEqual(observed, { frames: frames.slice(0, last + 1), onsets: [{ at, side }] })
  assert.deepEqual(observeOpening(start, actor, 0).frames, [frames[0]])
  assert.throws(() => observeOpening(start, actor, 1.5), RangeError)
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

test('removing peripheral defender samples preserves ball sensing and central sightings', () => {
  const start = opening(47000011)
  start.defender.x = start.receiver.x - 1.7
  start.defender.y = start.receiver.y - 3
  const first = play(start, fixed, { record: true }).frames[0].mind
  assert.equal(first.defender?.seen.zone, 'edge')
  const frames = play(start, fixed, { record: true, centralRival: true }).frames
  assert.equal(frames[0].mind.defender, undefined)
  assert.deepEqual(frames[0].mind.ball, first.ball)
  assert.ok(frames.some(f => f.mind.defender?.seen.zone === 'focus'))
  assert.ok(frames.every(f => f.mind.defender?.seen.zone !== 'edge'))
})
