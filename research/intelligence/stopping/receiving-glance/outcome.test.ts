import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from '../release-time/timing.ts'
import { incoming, response, type Step } from './outcome.ts'

const pass: Event = { time: 1.5, kind: 'strike', player: 'p', team: 0, action: 'pass', position: { x: 0, y: 0 } }
const supply: Event = { ...pass, time: 1, player: 's' }
const touch: Event = { ...pass, kind: 'touch', time: 1, action: 'receive' }
const rival: Event = { ...touch, player: 'r', team: 1 }
const trap: Event = { ...touch, player: 'm', position: { x: 2, y: 0 }, time: 2 }
const control: Event = { ...trap, kind: 'control', time: 2.25 }
const step = (tick: number, ...events: Event[]): Step => ({ tick, events, request: false })
const play = (...events: Event[]) => response('p', 20,
  [step(20, supply), { ...step(21, touch), request: true }, step(30, pass), ...events.map(e => step(Math.ceil(e.time * 20), e))])

test('the incoming impulse belongs to the prefix, even at the same time as a new touch', () => {
  const received = play(trap, control)
  assert.equal(received.contact, 0)
  assert.equal(received.request, .05)
  assert.equal(received.strike, .5)
  assert.equal(received.direct, 'm')
  assert.equal(incoming([supply], 'p', 0), 'teammatePass')
  assert.equal(incoming([supply, rival], 'p', 0), 'opponent')
  assert.equal(incoming([supply, { ...touch, kind: 'out' }], 'p', 0), 'unknown')
  assert.equal(incoming([pass], 'p', 0), 'self')
})

test('a different action, intervention or a whistle ends the opportunity before a later pass', () => {
  for (const event of [rival, { ...rival, kind: 'control' }, { ...pass, action: 'carry' },
    { ...pass, action: 'shoot' }, { ...pass, kind: 'second-touch' }] as Event[]) {
    const row = response('p', 20, [step(20), { ...step(30, event), request: true }, step(31, { ...pass, time: 1.55 })])
    assert.equal(row.strike, null)
    assert.equal(row.request, null)
    assert.equal(row.direct, null)
  }
})

test('simultaneous contests do not depend on the order of impulses', () => {
  const other = { ...rival, time: pass.time }
  for (const events of [[pass, other], [other, pass]]) {
    const result = response('p', 20, [step(20), step(30, ...events)])
    assert.equal(result.stop, 'shared')
    assert.equal(result.contact, .5)
    assert.equal(result.strike, null)
  }
  const whistle = response('p', 20, [step(20), step(30, pass, { ...pass, kind: 'offside' })])
  assert.equal(whistle.stop, 'whistle')
  assert.equal(whistle.strike, null)
})

test('a three-second strike is still a strike, and a timeout has no measured release time', () => {
  const at = (time: number) => response('p', 20, [step(20), step(81, { ...pass, time })])
  assert.equal(at(4).strike, 3)
  assert.equal(at(4.00001).strike, null)
  assert.equal(at(4.00001).stop, 'timeout')
})

test('direct reception requires the same uninterrupted player to touch and control in time', () => {
  assert.equal(play(trap, { ...control, time: 3.5 }).direct, 'm')
  assert.equal(play(trap, { ...control, time: 3.5001 }).direct, null)
  assert.equal(play(trap, { ...rival, time: 2.1 }, control).direct, null)
  assert.equal(play(trap, { ...trap, kind: 'offside' }, control).direct, null)
  assert.equal(play({ ...trap, position: { x: 1, y: 0 } }, control).direct, null)
  assert.equal(play({ ...pass, time: 1.7 }, trap, control).direct, null)
  assert.equal(play(control).direct, null)
})
