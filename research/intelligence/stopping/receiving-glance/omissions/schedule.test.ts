import assert from 'node:assert/strict'
import test from 'node:test'
import type { Track } from '../sightings/clock.ts'
import { schedule, unique } from './schedule.ts'

const a: Track = { id: 'a', initial: .45, mate: false, restricted: [3, 4], full: [1, 2, 3],
  order: 'earlier', difference: 'same' }
const b: Track = { ...a, id: 'b', initial: null, restricted: [], full: [4], order: 'fullOnly' }
const extra: Track[] = [{ ...a, mate: true, id: 'mate' }, { ...b, initial: 0, id: 'fresh' },
  { ...a, id: 'later', full: [4], order: 'later' }, { ...a, id: 'tied', full: [3], order: 'tie' }]

test('release the earlier rival on the waiting tick and the exclusive rival after the common limit', () => {
  const cuts = schedule([a, b, ...extra], 4)
  assert.deepEqual(cuts, [{ id: 'a', group: 'earlier', through: 2 }, { id: 'b', group: 'exclusive', through: 4 }])
  assert.deepEqual(unique(cuts), { earlier: [cuts[0]], exclusive: [cuts[1]], both: cuts })
  assert.throws(() => schedule([a, a], 4))
  assert.throws(() => schedule([b], 3))
})

test('avoid replaying an empty or repeated removal', () => {
  assert.deepEqual(unique([]), {})
  const first = schedule([a, ...extra], 4)
  assert.deepEqual(unique(first), { earlier: first })
  const only = schedule([b, ...extra], 4)
  assert.deepEqual(unique(only), { exclusive: only })
  assert.deepEqual(schedule([{ ...b, mate: true }, { ...a, initial: 0 }], 4), [])
})
