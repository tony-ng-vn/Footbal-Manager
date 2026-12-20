import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { probe } from './signal.ts'

test('one immediate play supplies a pre-contact observation and its own final reception', () => {
  for (const [seed, run, motion] of [
    [76000000, 0, true], [76000000, 7, true], [76000000, 8, false],
    [76000001, 0, null], [76000001, 16, null], // Both kicks precede the second sighting.
  ] as const) {
    const world = passStart(seed)
    const end = finishPossession(world, passOptions(0, run))
    assert.deepEqual(probe(world, run), { motion, received: outcome(end).received })
  }
})

test('compare the two velocity vectors without inferring the hidden run or reflecting each view', () => {
  // A turn with little speed change, a turn back to the opening velocity, and a steady lane crossing.
  assert.equal(probe(passStart(110043), 0).motion, true)
  assert.equal(probe(passStart(110030), 0).motion, false)
  assert.equal(probe(passStart(110007), 8).motion, false)
})
