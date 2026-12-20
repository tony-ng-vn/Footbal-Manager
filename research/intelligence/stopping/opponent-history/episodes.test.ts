import assert from 'node:assert/strict'
import test from 'node:test'
import { calibrate, score } from './episodes.ts'
import { panels, settings } from './schedule.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'

const first = 76000000

test('short approaches contribute their outcomes but no motion evidence', () => {
  const counts = calibrate(first, 2)
  assert.deepEqual(counts.motion, [1, 1, 0, 0, 0].map(positive => ({ positive, available: 1 })))
  assert.deepEqual(counts.outcomes, [1, 0, 2, 1, 1].map(positive => ({ positive, available: 2 })))
  counts.motion[4].available++
  assert.throws(() => score(first, 1, counts), /availability/)
})

test('episodes reset at batch boundaries and use only the first play as experience', () => {
  const counts = calibrate(first, 8)
  const episodes = score(first, 2, counts)
  assert.deepEqual(episodes[1], score(first + 16, 1, counts)[0])
  for (const panel of panels) {
    const group = episodes[0][panel]
    const index = episodes[0].flip - 1
    // At the unannounced flip the first play is still shared. Only the
    // defender on the second play might react differently.
    const a = group.persistent[index], b = group.switching[index]
    assert.equal(a.pMotion, b.pMotion)
    assert.equal(a.pOutcomes, b.pOutcomes)
    assert.equal(a.motion[0], b.motion[0])
    assert.equal(a.outcomes[0], b.outcomes[0])
    for (const setting of settings) {
      assert.equal(group[setting].length, 8)
      for (const [i, row] of group[setting].entries()) {
        assert.equal(row.neutral[0], episodes[0].intermediate.persistent[i].neutral[0])
        const world = passStart(first + 2 * i + 1)
        const end = finishPossession(world, passOptions(2 * row.motion[0], row.ticks))
        assert.equal(row.motion[1], outcome(end).received)
      }
    }
  }
})
