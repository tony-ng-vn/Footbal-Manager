import assert from 'node:assert/strict'
import test from 'node:test'
import { follow, describe, changes } from './options.mjs'

const view = (id, tick, motionUnknown = false) => ({
  d: { belief: { self: { id }, tick, ball: { age: 0, motionUnknown } } }
})
const event = (player, kind, tick) => ({
  kind, player, team: player === 'x' ? 1 : 0, time: tick / 20,
  decisionTick: kind === 'control' ? undefined : tick
})
const row = (...events) => ({ tick: 0, self: { id: 'a', team: 0 }, branch: { events } })

test('a second impulse from a held plan is not a new ranking', () => {
  const r = row({ ...event('a', 'strike', 1), aimTick: 0 },
    { ...event('a', 'strike', 4), aimTick: 0 }, event('x', 'control', 6))
  const result = follow(r, [view('a', 1), view('a', 5), view('a', 6)], 4)
  assert.deepEqual(result.own, [view('a', 5)])
  assert.equal(result.reusedBeforeMenu, true)
  assert.equal(follow(r, [view('a', 4)], 4).reusedBeforeMenu, false)
})

test('a first-time teammate strike has no post-contact choice', () => {
  const r = row(event('a', 'strike', 1), event('b', 'strike', 9))
  const result = follow(r, [view('b', 9), view('b', 12)], 4)
  assert.equal(result.firstTime, true)
  assert.equal(result.receiver, undefined)
})

test('receiver view follows contact and ends at the next handoff or whistle', () => {
  const r = row(event('a', 'strike', 1), event('b', 'touch', 9), event('b', 'control', 12),
    event('b', 'strike', 18), event('a', 'control', 24))
  const views = [view('b', 9), view('b', 11, true), view('b', 14), view('b', 20)]
  assert.deepEqual(follow(r, views, 4).receiver, view('b', 11, true))
  assert.deepEqual(follow(r, views, 4).fresh, view('b', 14))
  assert.equal(follow(r, views.slice(3), 4).receiver, undefined)
  r.branch.events.splice(1, 0, { kind: 'out', time: .3 })
  assert.equal(follow(r, views, 4).recipient, undefined)
})

test('a better motion estimate is not a newly visible or newly offered outlet', () => {
  const d = {
    belief: { self: { team: 0, id: 'a', vx: 0, vy: 0 }, ball: { x: 0, motionUnknown: true },
      others: [{ id: 'b', team: 0, age: 0 }], tick: 0 },
    candidates: [{ status: 'unknown', kick: { action: 'pass', route: { id: 'b', risk: 0 } } }],
    win: 0, direction: -1
  }
  const a = describe({ d, pressure: 0, routes: [{ id: 'b', status: 'observation' }] })
  d.belief.tick++
  d.belief.ball.motionUnknown = false
  d.candidates[0].status = 'known'
  const b = describe({ d, pressure: 0, routes: [{ id: 'b', status: 'known', meeting: { x: -2 } }] })
  const delta = changes(a, b)
  assert.deepEqual(delta.added, ['b'])
  assert.deepEqual(b.forward, ['b'])
  assert.deepEqual(delta.visibleAdded, [])
  assert.deepEqual(delta.offeredAdded, [])
  assert.equal(delta.freshBoth, false)
})
