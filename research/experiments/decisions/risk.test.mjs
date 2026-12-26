import assert from 'node:assert/strict'
import test from 'node:test'
import { compare, threats } from './risk.mjs'

test('a later defender update keeps the original absolute release for the receiver and preserves ties', () => {
  const start = { forecast: { delay: 1 } }
  const rivals = [{ id: 'a', score: .7 }, { id: 'b', score: .2 }, { id: 'c', score: .7 }]
  const result = threats((_, receiver, opponents, field, delay, receiverDelay) => {
    assert.equal(delay, .25)
    assert.equal(receiverDelay, 1)
    return { risk: Math.max(...opponents.map(p => p.score)) }
  }, start, rivals, .25)
  assert.deepEqual(result.leaders, ['a', 'c'])
  assert.equal(result.risk, .7)
})

test('post-contact and post-deadline rankings cannot explain the skipped alert', () => {
  const carry = { tick: 0, self: { id: 'a', team: 0 },
    d: { direction: 1, belief: { ball: { x: 0 } } }, branch: { plan: { kick: { action: 'carry' } } } }
  const alternative = (tick, events) => {
    const branch = { plan: { kick: { action: 'pass', route: { id: 'b' } } },
      reranks: [{ tick, kick: { action: 'carry' } }], events }
    const skipped = { branch, events }
    return compare(carry, { tick: 4, target: 'b', change: { at: 7 }, skipped }, skipped, 4)
  }
  assert.equal(alternative(8, []).ticksUntilSwitch, 1)
  assert.equal(alternative(80, []).ticksUntilSwitch, undefined)
  const touch = { time: .4, kind: 'touch', player: 'x', decisionTick: 8 }
  assert.equal(alternative(8, [touch]).ticksUntilSwitch, 1)
  assert.equal(alternative(9, [touch]).ticksUntilSwitch, undefined)
})
