import assert from 'node:assert/strict'
import test from 'node:test'
import { measure } from './consequences.mjs'

function sample(events, seconds = 4) {
  const self = { id: '7', team: 0 }
  const branch = { plan: { kick: { action: 'carry' } }, events }
  const d = { belief: { ball: { x: 8 } }, direction: -1 }
  return measure({ d, self, tick: 20, branch }, seconds)
}

const event = (time, player, kind, x = 8) => ({
  time, player, team: player === 'rival' ? 1 : 0, kind, position: { x },
  ...(kind === 'strike' && { action: 'carry', aimTick: 20 })
})

test('a delivery can be interrupted even when a teammate controls next', () => {
  const r = sample([event(1.1, '7', 'control'), event(1.2, 'rival', 'touch'),
    event(1.4, '7', 'strike'), event(2, '8', 'control', 5), event(3, 'rival', 'strike')])
  assert.equal(r.execution, 'interrupted')
  assert.equal(r.result, 'teammate')
  assert.equal(r.next.metres, 3)
  assert.equal(r.opponent.seconds, 2)
  assert.equal(r.opponentControl, null)
})

test('losing the race before the strike survives a subsequent recovery', () => {
  const r = sample([event(1.1, 'rival', 'control'), event(1.2, '7', 'strike')])
  assert.equal(r.result, 'opponent')
  assert.equal(r.lastTeam, null)
  assert.equal(r.strike, null)
})

test('a new command at the deadline cannot resolve a pending play', () => {
  const events = [event(2, '7', 'strike'), { ...event(5, '7', 'strike'), decisionTick: 100 }]
  assert.equal(sample(events).result, 'unresolved')
  assert.equal(sample(events, 6).carryStrikes, 2)
  assert.equal(sample([event(2, '7', 'strike'), event(5, '8', 'control')]).result, 'teammate')
})

test('restart events stay out and ambiguous decisive events are flagged', () => {
  const stop = { time: 2, kind: 'out' }
  assert.equal(sample([stop, event(4, 'rival', 'strike')]).opponent, null)
  assert.equal(sample([event(2, '7', 'strike'), stop]).result, 'review')
  assert.equal(sample([event(2, '7', 'strike'), event(2, 'rival', 'strike')]).result, 'review')
})
