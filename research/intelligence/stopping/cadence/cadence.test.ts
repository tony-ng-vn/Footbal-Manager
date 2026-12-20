import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession, recordPossession } from '../../../../src/possession.ts'
import { timingInput } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { bounds, separation, trace } from './cadence.ts'
import { assess } from './sweep.ts'

const trial = (values: number[], y: number[]) => ({ x: values.map(v => [v]), y })

test('a brief sighting between legal starts stays in memory after the views coincide', () => {
  const rows = [trial([0, 1, 0, 0, 0], [0, 0, 1, 0, 0]), trial([0, 2, 0, 0, 0], [0, 0, 0, 0, 1])]
  const { neither, sights, starts, both } = bounds(rows)
  assert.deepEqual(separation(rows), { at100: true, at50: true })
  assert.deepEqual([neither.observable, sights.observable, starts.observable, both.observable], [1, 2, 1, 2])
})

test('an earlier action can need a new sighting at that exact tick', () => {
  const rows = [trial([0, 1, 1], [0, 1, 0]), trial([0, 2, 2], [0, 0, 1])]
  const { neither, sights, starts, both } = bounds(rows)
  assert.deepEqual(separation(rows), { at100: false, at50: true })
  assert.deepEqual([neither.observable, sights.observable, starts.observable, both.observable], [1, 1, 1, 2])
  assert.equal(starts.omniscient, 2)
  assert.equal(both.opening, 1)
})

test('no future sighting can revise an immediate start and ties keep existing successes', () => {
  const now = trial([0, 0, 1], [1, 0, 0])
  const later = trial([0, 0, 2], [0, 0, 1])
  const tie = bounds([now, later])
  assert.deepEqual(tie.both, { opening: 1, observable: 1, omniscient: 2, rescued: 0, lost: 0 })
  assert.deepEqual(bounds([now, later, later]).both,
    { opening: 2, observable: 2, omniscient: 3, rescued: 2, lost: 1 })
  assert.equal(bounds([now]).neither.observable, 1)
})

test('a clean optimum can prefer another start when the visible history never changes', () => {
  const x = [[0], [0], [0]]
  const scores = assess([
    { x, received: [1, 1, 0], clean: [0, 1, 0], kicks: 3 },
    { x, received: [1, 0, 0], clean: [0, 0, 0], kicks: 3 },
  ])
  assert.equal(scores.received.both.observable, 2)
  assert.equal(scores.received.both.lost, 0)
  assert.equal(scores.clean.sights.observable, 0)
  assert.equal(scores.clean.starts.observable, 1)
  assert.equal(scores.clean.both.rescued, 1)
})

test('the dense sweep matches independent physical starts and held observations', () => {
  for (const [seed, run] of [[110000, 0], [110017, 6], [110018, 13]]) {
    const world = passStart(seed)
    const row = trace(world, run)
    const hold = recordPossession(world, passOptions(21, run))
    const expected = Array.from({ length: 21 }, (_, tick) => outcome(finishPossession(world, passOptions(tick, run))))
    assert.deepEqual(row.x, hold.slice(0, 21).map(s => timingInput(s.decisions.find(d => d.seen.self.id === 'home-8')!.seen)))
    assert.deepEqual(row.received, expected.map(r => Number(r.received)))
    assert.deepEqual(row.clean, expected.map(r => Number(r.clean)))
    assert.equal(row.kicks, expected.filter(r => r.kickTime !== null).length)
  }
})
