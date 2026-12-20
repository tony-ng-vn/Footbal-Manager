import assert from 'node:assert/strict'
import test from 'node:test'
import { summarize, type Contrast } from './summary.ts'

test('options from one receiver share a situation and empty openings stay in each group', () => {
  const outlet = { id: 'a', update: 'defender', sighting: 'both', position: 'eligible', metres: 13, forward: 11 }
  const row: Contrast = { seed: 1, press: .64, team: 0, player: 'p', tick: 14, ms: 250,
    gained: [outlet, { ...outlet, id: 'b', update: 'teammate', position: 'beyond' }],
    lost: [{ ...outlet, id: 'c', update: 'both', position: 'close', sighting: 'memory' }],
    offset: ['d'], line: { parent: 10, glance: null, actual: 14 } }
  const result = summarize([row, { ...row, press: .86, ms: 50 }], [1, 2])
  assert.deepEqual(result.map(r => r.situations), [0, 1, 1, 0])
  const { gained, lost, openings, offset, changed } = result[1]
  assert.deepEqual([changed, offset, gained.count, gained.situations, lost.count], [1, 1, 2, 1, 1])
  assert.deepEqual([gained.noGlanceLine, gained.noParentLine, lost.sighting.memory], [1, 0, 1])
  assert.deepEqual(openings.map(o => [o.seed, o.situations, o.eligibleGained, o.eligibleLost]),
    [[1, 1, 1, 0], [2, 0, 0, 0]])
  assert.equal(gained.byUpdate.teammate.beyond, 1)
  assert.equal(lost.byUpdate.both.close, 1)
})
