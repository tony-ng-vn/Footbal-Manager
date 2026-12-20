import assert from 'node:assert/strict'
import test from 'node:test'
import type { Boot, Runner } from '../../../../src/small-match/model.ts'
import { meter } from './power.ts'

test('sample the transition once, including a last substep with no inspect callback', () => {
  const instrument = meter()
  const spent = new Set<number>()
  const player = { id: 'a', team: 0, keeper: false, number: 4, facing: 0,
    x: 0, y: 0, vx: 0, vy: 0 } satisfies Runner
  const boot: Boot = { x: 0, y: 0, plant: -1, swing: 2, phase: 0 }
  const move = instrument.wrap(() => [{ ...boot }])
  assert.deepEqual(instrument.before({ tick: 0, spent }), [])
  for (let i = 0; i < 6; i++) {
    move([player], [])
    if (i === 0 || i === 5) spent.add(0)
    if (i === 1) spent.clear()
    if (i < 5) instrument.inspect(i + 1)
  }
  assert.deepEqual(instrument.before({ tick: 1, spent }), [
    { player: 'a', end: 1, inspected: true, swing: 2, plant: -1 },
    { player: 'a', end: 6, inspected: false, swing: 2, plant: -1 },
  ])
  for (let i = 0; i < 6; i++) move([player], [])
  assert.deepEqual(instrument.before({ tick: 2, spent }), [])
  assert.throws(() => instrument.before({ tick: 4, spent }))
})
