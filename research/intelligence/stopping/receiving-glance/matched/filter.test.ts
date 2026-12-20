import assert from 'node:assert/strict'
import test from 'node:test'
import { makeSensor } from '../../../../../src/small-match/perception/sight.ts'
import { filter, witness } from '../omissions/sensor.ts'

test('keep only genuine sightings on the selected ticks, including the last, then release', () => {
  const self = { id: 'us', team: 1 as const, number: 2, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
  const cuts = [{ id: 'them', group: 'earlier' as const, through: 5, keep: [1, 3, 5] }]
  const masked = filter(7, cuts)
  const look = makeSensor({ runners: masked.runners }, 0, { direction: 0 })
  const check = witness(7, cuts, 0)
  const seen = [2, 3, 4, -1, 5, 6, 7].map((x, i) => {
    const rival = { ...self, team: 0 as const, id: 'them', x }
    const input = { tick: i + 7, self, justTouched: false, ball: { x: 0, y: 2, vx: 0, vy: 0 }, others: [rival] }
    const view = look(input)
    check(input, view, masked.dropped)
    return view.others[0]
  })
  assert.deepEqual(seen.map(p => p.age), [0, 0, .05, .1, .15, 0, 0])
  assert.equal(seen[5].vx, 15)
  assert.deepEqual(masked.dropped, [{ id: 'them', tick: 9 }, { id: 'them', tick: 11 }])
})
