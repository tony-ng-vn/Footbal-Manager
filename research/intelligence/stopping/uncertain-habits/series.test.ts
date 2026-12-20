import assert from 'node:assert/strict'
import test from 'node:test'
import { forecast, type Forecast } from '../../../../src/pass-forecast.ts'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { likelihood, plan } from '../opponent-history/belief.ts'
import frozen from '../opponent-history/results/frozen.json' with { type: 'json' }
import { panels, settings } from '../opponent-history/schedule.ts'
import { attempt } from '../ordinary-passes/attempt.ts'
import { series as ordinary } from '../ordinary-passes/series.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { estimate } from './observer.ts'
import { series } from './series.ts'

const first = 78000000

test('each estimate and recorded signal replays from that policy alone', () => {
  const originals = ordinary(first, 2)
  const calibration = likelihood(frozen.counts.motion)
  const episodes = series(first, 2)
  assert.deepEqual(episodes[1], series(first + 16, 1)[0])
  let missing = 0, changes = 0, differentSights = 0
  for (const [i, episode] of episodes.entries()) {
    assert.equal(episode.flip, originals[i].flip)
    for (const panel of panels) for (const setting of settings) {
      const rows = episode[panel][setting]
      assert.equal(rows.length, 16)
      for (const [j, row] of rows.entries()) {
        const old = originals[i][panel][setting][j]
        for (const field of ['ticks', 'observedBefore', 'before', 'pBefore', 'neutral', 'immediate', 'wait', 'forecast'] as const)
          assert.deepEqual(row[field], old[field])
        const history = rows.slice(Math.max(j - 4, 0), j)
        const world = passStart(first + 16 * i + j)
        const values = forecast(policy as Forecast, reflect(passInput(world)))
        for (const key of ['mixed', 'half'] as const) {
          const p = estimate(history.map(r => r.cue[key]), calibration)[key]
          const slot = plan(values, p)
          assert.equal(row.probability[key], p)
          if (j === 0) assert.equal(slot, row.neutral[0])
          const fresh = attempt(world, row.ticks, slot)
          assert.deepEqual(row[key], fresh.result)
          assert.equal(row.cue[key], fresh.before)
          if (fresh.before !== row.observedBefore) differentSights++
          if (fresh.before === null) missing++
          if (slot !== row.before[0]) changes++
        }
      }
    }
  }
  assert.ok(missing > 0 && changes > 0 && differentSights > 0)
})
