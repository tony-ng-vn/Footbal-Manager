import assert from 'node:assert/strict'
import test from 'node:test'
import { timing, visibility } from './score.ts'

const miss = { strike: null, contact: null, request: null, direct: null, stop: 'timeout' as const }
const strike = { strike: 1, contact: 0, request: .5, direct: 'mate', stop: 'pass' as const }

test('paired timing separates censored opportunities, traded strikes and changes of receiver', () => {
  const rows = [
    { parent: miss, glance: strike }, { parent: strike, glance: miss },
    { parent: miss, glance: miss }, { parent: strike, glance: { ...strike, strike: .5, direct: 'other' } },
  ]
  const result = timing(rows)
  assert.equal(result.cappedDeltaMs, -125)
  assert.equal(result.bothDeltaMs, -500)
  assert.equal(result.otherReceiver, 1)
  assert.equal(result.earlier, 1)
  for (const counts of [result.contact, result.request, result.strike, result.direct])
    assert.deepEqual(counts, { parent: 2, glance: 2, gained: 1, lost: 1, both: 1 })
  assert.equal(timing(rows.slice(0, 2)).bothDeltaMs, null)
  assert.equal(timing([rows[2]]).cappedDeltaMs, 0)
  assert.equal(timing([]).cappedDeltaMs, null)
})

test('a missed snapshot is not a tie, and a single glance can gain and lose several options', () => {
  const none = { gained: [], lost: [], refreshed: [], remembered: [] }
  const delta = { mates: none, rivals: { ...none, lost: ['x'], remembered: ['x'] }, ball: -1,
    candidates: { parent: ['one'], glance: ['two', 'three'] },
    options: { gained: ['two', 'three'], lost: ['one'] } }
  const result = visibility([null, { delta }])
  assert.equal(result.available, 1)
  assert.equal(result.options.gained, 2)
  assert.equal(result.options.lost, 1)
  assert.equal(result.options.traded, 1)
  assert.equal(result.rivals.remembered, 1)
  assert.equal(result.ball.lost, 1)
})
