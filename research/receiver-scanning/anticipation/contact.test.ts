import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recover, yieldToBall } from '../../../src/small-match/ankle.ts'
import { track } from '../attention.ts'
import { opening, play } from '../drill.ts'
import { anticipate } from './receive.ts'

test('the match contact check carries its own ankle state between physical steps', () => {
  const start = opening(55_000_042)
  const sets = new Set()
  const run = () => play(start, track, { plan: anticipate(), contact: {
    beforeKick: true, recover,
    yieldToBall(ankles, feet, ball) {
      sets.add(ankles)
      yieldToBall(ankles, feet, ball)
    },
  } })
  const first = run()
  assert.equal(sets.size, 1)
  assert.ok(first.outcome.kick)
  assert.deepEqual(run(), first)
  assert.equal(sets.size, 2)
})
