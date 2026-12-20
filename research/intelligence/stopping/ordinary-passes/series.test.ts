import assert from 'node:assert/strict'
import test from 'node:test'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { playOpening } from '../opening_trials.ts'
import { belief, likelihood } from '../opponent-history/belief.ts'
import { calendar, panels, settings } from '../opponent-history/schedule.ts'
import frozen from '../opponent-history/results/frozen.json' with { type: 'json' }
import { series } from './series.ts'

const first = 77000000

test('each estimate uses only earlier attempts by the same player, even across the switch', () => {
  const [one, two] = series(first, 2)
  assert.deepEqual(series(first + 16, 1)[0], two)
  const calibration = likelihood(frozen.counts.motion)
  let afterTouch = 0
  for (const [i, episode] of [one, two].entries()) {
    const schedule = calendar(first + 16 * i)
    assert.equal(episode.flip, 2 * schedule.flip)
    for (const p of panels) {
      const group = episode[p]
      const switched = episode.flip - 1
      assert.deepEqual(group.persistent.slice(0, switched), group.switching.slice(0, switched))
      for (const key of ['before', 'through'] as const) {
        assert.equal(group.switching[switched][key][0], group.persistent[switched][key][0])
      }
      for (const s of settings) {
        const rows = group[s]
        assert.equal(rows.length, 16)
        for (const [j, r] of rows.entries()) {
          const past = rows.slice(Math.max(0, j - 4), j)
          assert.equal(r.pBefore, belief(past.map(a => a.observedBefore), calibration))
          assert.equal(r.pThrough, belief(past.map(a => a.observedThrough), calibration))
          assert.equal(r.ticks, schedule.rounds[j >> 1][p][j % 2 ? 'target' : 'probe'][s])
          if (r.postContact) {
            assert.notEqual(r.observedThrough, null)
            if (r.through[0] === r.before[0]) assert.equal(r.observedBefore, null)
            afterTouch++
          }
        }
      }
    }
  }
  assert(afterTouch > 0)
})

test('the original simulator agrees on the delayed, immediate and live actions', () => {
  const rows = series(first, 1)[0].intermediate.persistent
  for (const [i, row] of rows.entries()) {
    const check = playOpening(passStart(first + i), row.ticks,
      { before: row.before[0], through: row.through[0], neutral: row.neutral[0] }, 100)
    assert.deepEqual(check, { ticks: row.ticks, before: row.before, through: row.through,
      neutral: row.neutral, immediate: row.immediate, wait: row.wait, forecast: row.forecast })
  }
  assert.throws(() => series(2**32 - 15, 1))
})
