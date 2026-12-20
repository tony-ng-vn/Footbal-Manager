import assert from 'node:assert/strict'
import test from 'node:test'
import type { Track } from '../sightings/clock.ts'
import { cuts, plan } from './schedule.ts'

const a: Track = { id: 'a', mate: false, initial: .1, full: [1, 3, 5, 7], restricted: [3],
  order: 'earlier', difference: 'same' }
const b: Track = { ...a, id: 'b', initial: null, full: [2, 3, 4], restricted: [], order: 'fullOnly' }

test('separate both groups and preserve the spacing between disjoint pairs', () => {
  const jobs = plan([a, b, { ...a, id: 'fresh', initial: 0 }, { ...b, id: 'mate', mate: true },
    { ...b, id: 'once', full: [4] }], 7)
  assert.deepEqual(jobs.map(j => [j.group, j.count, j.tracks.map(t => t.id)]),
    [['earlier', 1, ['a']], ['earlier', 2, ['a']], ['exclusive', 1, ['b']]])
  assert.deepEqual(cuts(jobs[1], 'early'), [{ id: 'a', group: 'earlier', through: 7, keep: [1, 3] }])
  assert.deepEqual(cuts(jobs[1], 'late')[0].keep, [5, 7])
  assert.deepEqual(cuts(jobs[2], 'late')[0].keep, [4])
  assert.deepEqual(cuts(jobs[2], 'early')[0].keep, [2])
})

test('reject duplicated or out-of-window times and do not use invalid motion pairs', () => {
  for (const full of [[1, 2, 2, 3], [1, 3, 2], [1, 6, 11, 16]])
    assert.throws(() => plan([{ ...a, full }], 15))
  for (const full of [[1, 3, 5], [1, 2, 5, 7], [1, 7, 9, 15]])
    assert.deepEqual(plan([{ ...a, full }], 15).map(j => j.count), [1])
  assert.deepEqual(plan([{ ...a, full: [1, 6, 9, 14] }], 15).map(j => j.count), [1, 2])
  assert.deepEqual(plan([{ ...b, full: [5] }], 5), [])
})
