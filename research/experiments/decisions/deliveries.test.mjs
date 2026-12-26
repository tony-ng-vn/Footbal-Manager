import assert from 'node:assert/strict'
import test from 'node:test'
import { delivery } from './deliveries.mjs'

const row = { tick: 20, self: { id: 'a', team: 0 } }
const kick = { action: 'pass', route: { id: 'b' } }
const strike = { time: 3, player: 'a', kind: 'strike', action: 'pass', decisionTick: 59,
  aimTick: 40, intendedReceiver: 'b' }
const arrival = { time: 4, player: 'b', kind: 'control' }
const check = (...events) => delivery(row, { plan: { kick }, events }, 40, 4)

test('preparation consumes part of the original deadline even with a new aim', () => {
  assert.equal(check(strike, { ...arrival, time: 5 }).outcome, 'clean')
  assert.equal(check({ ...strike, aimTick: 46 }, { ...arrival, time: 5.1 }).outcome, 'pending')
  assert.equal(check({ ...strike, time: 5, decisionTick: 100 }).aim, 'pending')
})

test('later control cannot turn an abandoned or deflected pass into a clean delivery', () => {
  const touch = { player: 'x', kind: 'touch', time: 3.5 }
  assert.equal(check({ ...strike, action: 'carry' }, arrival).aim, 'otherAction')
  assert.equal(check({ ...strike, intendedReceiver: 'c' }, arrival).aim, 'otherRecipient')
  assert.equal(check(strike, touch, arrival).outcome, 'deflected')
  assert.equal(check(strike, { ...touch, player: 'b' }, arrival).outcome, 'clean')
  assert.equal(check(strike, arrival, { ...touch, time: 4 }).outcome, 'review')
  assert.equal(check(strike, { kind: 'out', time: 3.9 }, arrival).outcome, 'stoppage')
})
