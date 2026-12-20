import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent, MatchEvent, Runner } from '../../../src/small-match/model.ts'
import { qualify, trace } from './outlet.ts'

const self: Runner = { id: 'a', team: 0, number: 3, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
const rival = { ...self, id: 'c', team: 1 as const, x: 0, y: 1.5, age: .1 }
const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
const view: Belief = { tick: 20, self, others: [rival], ball, justTouched: false }
const plan: Intent = { action: 'pass', facing: 0, aim: { x: 15, y: 0 }, target: ball, swing: 9, reason: '' }
const point = { view, plan }
const strike: MatchEvent = { kind: 'strike', time: 1.3, position: ball, team: 0, player: 'a', action: 'pass' }
const touch: MatchEvent = { kind: 'touch', time: 2.7, position: { x: 12, y: 8 }, team: 0, player: 'b' }
const control: MatchEvent = { ...touch, kind: 'control', time: 3 }

test('the passer needs a visible ball, a long aim and pressure in the private view', () => {
  const offer = qualify(view, plan)
  assert.equal(offer?.metres, 15)
  assert.equal(offer?.pressure, .4)
  assert.equal(qualify(view, { ...plan, aim: { x: 12, y: 5 } }), undefined)
  assert.equal(qualify(view, { ...plan, action: 'carry' }), undefined)
  assert.equal(qualify({ ...view, others: [] }, plan), undefined)
  assert.equal(qualify({ ...view, others: [{ ...rival, age: .5 }] }, plan), undefined)
  assert.equal(qualify({ ...view, ball: { ...ball, age: .05 } }, plan), undefined)
})

test('a long plan or a short reception cannot stand in for long direct control', () => {
  const compare = (events: MatchEvent[]) => trace(point, events, 4)
  const hit = compare([strike, touch, control])
  assert.equal(hit.longDirect, true)
  assert.equal(hit.travelMetres, Math.hypot(12, 8))
  const short = compare([strike, { ...touch, position: { x: 13, y: 0 } }, control])
  assert.equal(short.outcome, 'direct')
  assert.equal(short.longDirect, false)
  assert.equal(compare([strike, { ...touch, team: 1, player: 'c' }, touch, control]).longDirect, false)
  assert.equal(compare([strike, touch, { ...control, time: 3.4 }]).longDirect, false)
  assert.equal(compare([strike, touch, { ...control, time: 3.4 }]).late, true)
})

test('intervening events close the opportunity and incomplete recordings stay explicit', () => {
  const stolen = { ...control, kind: 'control' as const, time: 1.05, player: 'c', team: 1 as const }
  const lost = trace(point, [stolen, strike, touch, control], 4)
  assert.equal(lost.outcome, 'lost')
  assert.equal(lost.strike, null)
  assert.equal(trace(point, [{ ...stolen, time: 1 }, strike, touch, control], 4).longDirect, true)
  assert.equal(trace(point, [{ ...strike, time: 2.1 }], 4).strike, null)
  assert.equal(trace(point, [strike, { ...strike, time: 1.4 }, touch, control], 4).longDirect, false)
  assert.equal(trace(point, [], 1.99).outcome, 'incomplete')
  assert.equal(trace(point, [strike, touch], 3.2).outcome, 'incomplete')
  assert.equal(trace(point, [], 2.1).outcome, 'noKick')
  assert.equal(trace(point, [], 2.1).fullWindow, false)
})
