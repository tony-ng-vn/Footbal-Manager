import assert from 'node:assert/strict'
import test from 'node:test'
import { paired, decision } from './summary.ts'

const miss = { strike: null, contact: null, request: null, direct: null, stop: 'timeout' as const }
const pass = { strike: 2, contact: 1, request: 1.25, direct: 'mate', stop: 'pass' as const }

test('use all opportunities for the cap and only comparable recipients for timing counts', () => {
  const group = paired([
    { a: miss, b: pass, from: null, to: 'mate' },
    { a: pass, b: { ...miss, request: 2 }, from: 'mate', to: null },
    { a: miss, b: miss, from: null, to: null },
    { a: pass, b: { ...pass, request: 1, strike: 1 }, from: 'mate', to: 'other' },
    { a: pass, b: pass, from: 'mate', to: 'mate' },
  ])
  assert.equal(group.cappedDeltaMs, -200)
  assert.equal(group.strike.gained, 1)
  assert.equal(group.strike.lost, 1)
  assert.equal(group.strike.both, 2)
  assert.equal(group.direct.lost, 1)
  assert.equal(group.earlier, 1)
  assert.equal(group.requestEarlier, 1)
  assert.equal(group.requestLater, 1)
  assert.equal(group.changedTarget, 1)
  assert.equal(group.sameTarget.cases, 1)
  assert.equal(group.sameTarget.earlier, 0)
  assert.equal(group.sameTarget.requestEarlier, 0)
})

test('two residual strikes with unknown command recipients do not count as the same target', () => {
  const result = paired([{ a: pass, b: pass, from: null, to: null }])
  assert.equal(result.unknownTarget, 1)
  assert.equal(result.sameTarget.cases, 0)
  assert.equal(result.changedTarget, 0)
  assert.equal(paired([]).cappedDeltaMs, null)
})

test('require coverage and improvement without losing a direct reception at each press', () => {
  const qualifies = { pairedOpenings: 6, cappedDeltaMs: -50, lostDirect: 0 }
  assert.equal(decision([qualifies, qualifies]), true)
  for (const edit of [{ pairedOpenings: 5 }, { cappedDeltaMs: 0 }, { cappedDeltaMs: null }, { lostDirect: 1 }])
    assert.equal(decision([qualifies, { ...qualifies, ...edit }]), false)
  assert.equal(decision([qualifies]), false)
})
