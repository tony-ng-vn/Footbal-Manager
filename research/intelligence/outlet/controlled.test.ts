import assert from 'node:assert/strict'
import test from 'node:test'
import { grid, summarize } from './controlled.ts'

test('the controlled grid has one distinct opening per combination', () => {
  const starts = [...grid()]
  assert.equal(starts.length, 1536)
  assert.equal(new Set(starts.map(s => JSON.stringify(s))).size, starts.length)
  assert.ok(starts.every(s => s.metres > 13 && Math.abs(s.side) < 3 && s.gap > .61))
})

test('retain paired changes when wins and losses cancel or either side misses the ball', () => {
  const missed = { time: null, longDirect: false, late: false, outcome: 'noKick' }
  const goal = { time: .3, longDirect: true, late: false, outcome: 'direct' }
  const shorter = { ...goal, time: .4, longDirect: false }
  const tally = summarize([
    null, { go: missed, delay: goal }, { go: goal, delay: missed },
    { go: goal, delay: goal }, { go: shorter, delay: goal }, { go: goal, delay: shorter },
    { go: missed, delay: missed },
  ])
  assert.equal(tally.eligible, 6)
  assert.equal(tally.excluded, 1)
  assert.deepEqual(tally.longDirect, { both: 1, rescued: 2, lost: 2, neither: 1 })
  assert.deepEqual(tally.timing, { earlier: 1, same: 1, later: 1, goOnly: 1, delayOnly: 1, neither: 1 })
})
