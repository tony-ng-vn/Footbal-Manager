import assert from 'node:assert/strict'
import { test } from 'node:test'
import { track } from '../attention.ts'
import { opening, play } from '../drill.ts'
import { receive } from '../players.ts'
import type { Mind } from '../perception.ts'
import { anticipate, meetingDepth, readLine } from './receive.ts'
import { learned } from '../frozen.ts'
import { capture, gap, memory, normal } from '../perception.ts'

test('a receiving plan gets only remembered observations, its own starting position and touch', () => {
  const s = opening(55_000_007)
  s.defender.x = s.receiver.x + 3
  const seen: Mind[] = []
  const first = play(s, track, { plan(mind, home, touched, response) {
    assert.deepEqual(Object.keys(home).sort(), ['x', 'y'])
    seen.push(mind)
    return receive(mind, home, touched, response)
  } })
  assert.ok(seen.length > 3)
  assert.equal(seen[0].defender, undefined)
  assert.deepEqual(Object.keys(seen[0]).sort(), ['ball', 'defender', 'gaze', 'passer', 'self'])
  assert.deepEqual(first, play(s, track))
})

test('unseen changes to aim, swing and defender leave the opening decision unchanged', () => {
  const a = opening(55_000_055)
  a.defender.x = a.receiver.x + 3
  const b = structuredClone(a)
  b.direction += .08
  b.power = 11
  b.defender.y = 2 * a.receiver.y - a.defender.y
  const start = (s: typeof a) => play(s, learned(), { plan: anticipate(), record: true }).frames[0]
  const x = start(a), y = start(b)
  assert.equal(x.mind.defender, undefined)
  assert.deepEqual(x.mind, y.mind)
  assert.deepEqual(x.intent, y.intent)
  assert.equal(x.look, y.look)
})

test('a misleading approach is corrected by observed flight and survives a missing frame', () => {
  const s = opening(55_000_031), home = s.receiver
  const image = { self: home, passer: { x: -7, y: 0 }, defender: s.defender, ball: { x: -6, y: 0 } }
  const update = memory(), estimate = readLine()
  const see = (i: number, gaze: number) => estimate(update(i, capture(image, gaze, normal)), home)
  assert.equal(see(0, Math.PI)!.course, 0)
  image.ball = { x: -5, y: .25 }
  const fixed = see(1, Math.PI)!
  assert.ok(fixed.course > .2)
  image.ball = { x: -5, y: -4 }
  assert.deepEqual(see(2, 0), fixed)
})

test('a longer visible approach permits a deeper meeting point without changing the kick', () => {
  assert.ok(meetingDepth(10, 1.1) < meetingDepth(10, 2.6))
  for (const group of ['standard', 'fast', 'cut'] as const) {
    const s = opening(55_000_029, group)
    const a = play(s, track, { record: true })
    const b = play(s, track, { plan: anticipate(), record: true })
    assert.deepEqual(a.events.find(e => e.kind === 'strike'), b.events.find(e => e.kind === 'strike'))
    assert.ok(gap(a.frames[0].intent.target, b.frames[0].intent.target) > .1)
    assert.deepEqual(b.outcome, play(s, track, { plan: anticipate() }).outcome)
  }
})
