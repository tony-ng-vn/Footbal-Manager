import assert from 'node:assert/strict'
import test from 'node:test'
import { collect, compare, panel } from './bench.ts'
import { cover, score, timeline } from './danger.ts'
import { capture, reference } from './passage.ts'
import { possessions, sides } from '../../small-match/evaluation/events.ts'

test('the instrument rejects slower or absent cover and cannot pass a missing opening', () => {
  const original = collect('development')
  const check = (candidate: typeof original) => compare(original, candidate)[0]
  assert.equal(check(original).passed, false)
  const missing = structuredClone(original)
  missing.rows.pop()
  assert.throws(() => check(missing), /missing openings/)
  const changed = structuredClone(original)
  changed.rows[0].input = 'different fixture'
  assert.throws(() => check(changed), /missing openings/)

  // Synthetic report controls only. Improve quiet returns without suppressing
  // a single turnover-related turn or changing any arrival opportunity.
  const improved = structuredClone(original)
  for (const row of improved.rows) row.starts.returns = 0
  assert.equal(check(improved).passed, true)
  const thin = structuredClone(improved)
  for (const row of thin.rows) row.starts.windows = Math.floor(row.starts.windows / 2)
  assert.equal(check(thin).checks.retention, false)
  const late = structuredClone(improved), frozen = structuredClone(improved)
  for (const [i, row] of original.rows.entries()) {
    const { events, frames } = capture(reference(row.seed))
    const counts = sides(), feed = possessions(counts)
    for (const e of events) feed(e, false)
    const { losses } = timeline(events, frames.length - 1)
    assert.equal(losses.length, counts[0].turnovers + counts[1].turnovers)
    late.rows[i].responses = losses.map(loss => cover(frames, loss, 10))
    frozen.rows[i].responses = losses.map(loss => cover(frames, loss, Infinity))
  }
  assert.equal(check(frozen).checks.assisted, false)
  assert.equal(check(late).checks.sharedResponse, false)
  assert.equal(check(late).passed, false)
})

test('the two panels use disjoint seeds and neither opens the reserved set', () => {
  const dev = panel('development'), independent = panel('validation')
  assert.equal(independent.length, 16)
  assert.ok(independent.every(a => dev.every(b => b.seed !== a.seed)))
  assert.ok([...dev, ...independent].every(a => a.seed < 9841000 || a.seed > 9841099))
  assert.throws(() => panel('final'))
})

test('a disputed switch and a settled loss stay outside the quiet reversal gate', () => {
  const first = score(capture(reference(83167), 12))
  const anchor = first.examples.find(x => x.tick === 200 && x.player === 'home-2')
  assert.equal(anchor?.label, 'unsettled')
  assert.ok(Math.abs(anchor.angle - 171.455) < .001)
  const second = score(capture(reference(2204), 16))
  assert.equal(second.examples.find(x => x.tick === 280 && x.player === 'away-11')?.label, 'transition')
})
